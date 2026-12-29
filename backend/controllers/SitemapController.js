const db = require('../db');

const DEFAULT_SITE_URL = 'https://v2.komiknesiaku.com';
const DEFAULT_API_URL = 'https://api-be.komiknesia.my.id';
const ITEMS_PER_PAGE = 5000;

const normalizeUrl = (url, fallback) => {
  const raw = (url || '').trim();
  const base = raw || fallback;
  return base.replace(/\/+$/, '');
};

const getEnv = (key) => {
  const env = globalThis.process?.env || {};
  return env[key];
};

const getSiteUrl = (req) => {
  const envSiteUrl = getEnv('SITE_URL');
  if (envSiteUrl) {
    return normalizeUrl(envSiteUrl, DEFAULT_SITE_URL);
  }
  return normalizeUrl(DEFAULT_SITE_URL, DEFAULT_SITE_URL);
};

const getApiUrl = () => {
  const envApiUrl = getEnv('API_URL');
  return normalizeUrl(envApiUrl, DEFAULT_API_URL);
};

// Base URL used in <loc> tags of sitemapindex (defaults to frontend site URL)
const getSitemapBaseUrl = (req) => {
  const envUrl = getEnv('SITEMAP_BASE_URL');
  if (envUrl) {
    return normalizeUrl(envUrl, DEFAULT_SITE_URL);
  }
  if (req && typeof req.get === 'function') {
    const forwardedHost = req.get('x-forwarded-host');
    const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
    if (forwardedHost && !forwardedHost.includes('api-be')) {
      return `${proto}://${forwardedHost}`.replace(/\/+$/, '');
    }
  }
  return getSiteUrl(req);
};

const escapeXml = (unsafe) => {
  return String(unsafe ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
};

const formatDate = (dateVal) => {
  if (!dateVal) return new Date().toISOString().split('T')[0];
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return new Date().toISOString().split('T')[0];
    return d.toISOString().split('T')[0];
  } catch {
    return new Date().toISOString().split('T')[0];
  }
};

const parsePageParam = (rawPage) => {
  if (!rawPage) return 1;
  const cleaned = String(rawPage).replace(/\.xml$/i, '').trim();
  const parsed = parseInt(cleaned, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
};

// In-memory cache
const memoryCache = new Map();

const setCache = (key, data, ttlMs) => {
  if (memoryCache.size > 200) {
    const now = Date.now();
    for (const [k, v] of memoryCache.entries()) {
      if (now > v.expiresAt) {
        memoryCache.delete(k);
      }
    }
  }
  memoryCache.set(key, {
    data,
    expiresAt: Date.now() + ttlMs,
  });
};

const getCache = (key) => {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.data;
};

const robots = (req, res) => {
  const siteUrl = getSiteUrl(req);
  const robotsTxt = `# robots.txt for KomikNesia
# ${siteUrl}

User-agent: *
Allow: /sitemap.xml
Allow: /sitemap-index.xml
Allow: /sitemap/static/
Allow: /sitemap/series/
Allow: /sitemap/chapter/
Allow: /sitemap/chapters/
Allow: /sitemap-manga.xml
Allow: /sitemap-chapters.xml

# Sitemap location
Sitemap: ${siteUrl}/sitemap.xml
`;

  res.set('Content-Type', 'text/plain');
  res.send(robotsTxt);
};

// Static pages listed in /sitemap/static/1.xml
const getStaticPages = (siteUrl) => {
  const now = formatDate();
  return [
    { loc: `${siteUrl}/`, priority: '1.0', changefreq: 'daily', lastmod: now },
    { loc: `${siteUrl}/populer`, priority: '0.9', changefreq: 'daily', lastmod: now },
    { loc: `${siteUrl}/library`, priority: '0.8', changefreq: 'daily', lastmod: now },
    { loc: `${siteUrl}/content`, priority: '0.8', changefreq: 'daily', lastmod: now },
    { loc: `${siteUrl}/akun`, priority: '0.5', changefreq: 'monthly', lastmod: now },
    { loc: `${siteUrl}/content?project=true`, priority: '0.8', changefreq: 'daily', lastmod: now },
    { loc: `${siteUrl}/content?order=Update`, priority: '0.8', changefreq: 'daily', lastmod: now },
    { loc: `${siteUrl}/content?order=Added`, priority: '0.8', changefreq: 'daily', lastmod: now },
    { loc: `${siteUrl}/jadwal`, priority: '0.7', changefreq: 'daily', lastmod: now },
    { loc: `${siteUrl}/leaderboard`, priority: '0.6', changefreq: 'weekly', lastmod: now },
    { loc: `${siteUrl}/premium`, priority: '0.6', changefreq: 'weekly', lastmod: now },
    { loc: `${siteUrl}/contact`, priority: '0.5', changefreq: 'monthly', lastmod: now },
  ];
};

/**
 * /sitemap.xml (Sitemap Index)
 * Lists /sitemap/static/1.xml, series shards, and chapter shards.
 * Automatically expands with additional shards when items exceed 5000 per shard.
 */
const sitemapIndex = async (req, res) => {
  try {
    const sitemapBaseUrl = getSitemapBaseUrl(req);
    const cacheKey = `sitemap:index:${sitemapBaseUrl}`;
    const cached = getCache(cacheKey);
    if (cached) {
      res.set('Content-Type', 'application/xml');
      return res.send(cached);
    }

    const [mangaCountRows] = await db.execute(`
      SELECT COUNT(*) as count, MAX(updated_at) as latest
      FROM manga 
      WHERE slug IS NOT NULL AND slug != ''
    `);

    const [chapterCountRows] = await db.execute(`
      SELECT COUNT(*) as count, MAX(updated_at) as latest
      FROM chapters 
      WHERE slug IS NOT NULL AND slug != ''
    `);

    const totalSeries = Number(mangaCountRows[0]?.count) || 0;
    const totalChapters = Number(chapterCountRows[0]?.count) || 0;

    const seriesPages = Math.max(1, Math.ceil(totalSeries / ITEMS_PER_PAGE));
    const chapterPages = Math.max(1, Math.ceil(totalChapters / ITEMS_PER_PAGE));

    const now = formatDate();
    const seriesLatest = formatDate(mangaCountRows[0]?.latest);
    const chapterLatest = formatDate(chapterCountRows[0]?.latest);

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

    // 1. Static pages sitemap
    xml += '  <sitemap>\n';
    xml += `    <loc>${escapeXml(sitemapBaseUrl)}/sitemap/static/1.xml</loc>\n`;
    xml += `    <lastmod>${now}</lastmod>\n`;
    xml += '  </sitemap>\n';

    // 2. Series sitemaps (/sitemap/series/1.xml, 2.xml, ...)
    for (let i = 1; i <= seriesPages; i++) {
      xml += '  <sitemap>\n';
      xml += `    <loc>${escapeXml(sitemapBaseUrl)}/sitemap/series/${i}.xml</loc>\n`;
      xml += `    <lastmod>${seriesLatest}</lastmod>\n`;
      xml += '  </sitemap>\n';
    }

    // 3. Chapter sitemaps (/sitemap/chapter/1.xml, 2.xml, ...)
    for (let i = 1; i <= chapterPages; i++) {
      xml += '  <sitemap>\n';
      xml += `    <loc>${escapeXml(sitemapBaseUrl)}/sitemap/chapter/${i}.xml</loc>\n`;
      xml += `    <lastmod>${chapterLatest}</lastmod>\n`;
      xml += '  </sitemap>\n';
    }

    xml += '</sitemapindex>';

    res.set('Content-Type', 'application/xml');
    res.send(xml);

    setCache(cacheKey, xml, 5 * 60 * 1000); // 5 minutes cache
  } catch (error) {
    console.error('Error generating sitemap index:', error);
    res
      .status(500)
      .set('Content-Type', 'application/xml')
      .send(
        '<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></sitemapindex>'
      );
  }
};

/**
 * /sitemap/static/:page.xml
 * Contains key landing and navigation pages (Home, Populer, Library, Genre, Akun, Project, Last Update, New komik, etc.)
 */
const sitemapStatic = async (req, res) => {
  try {
    const siteUrl = getSiteUrl(req);
    const page = parsePageParam(req.params.page);
    const cacheKey = `sitemap:static:${siteUrl}:${page}`;
    const cached = getCache(cacheKey);
    if (cached) {
      res.set('Content-Type', 'application/xml');
      return res.send(cached);
    }

    const allPages = getStaticPages(siteUrl);
    const safeLimit = ITEMS_PER_PAGE;
    const startIndex = (page - 1) * safeLimit;
    const pageItems = allPages.slice(startIndex, startIndex + safeLimit);

    if (page > 1 && pageItems.length === 0) {
      res.status(404).set('Content-Type', 'application/xml');
      return res.send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>'
      );
    }

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

    for (const pageItem of pageItems) {
      xml += '  <url>\n';
      xml += `    <loc>${escapeXml(pageItem.loc)}</loc>\n`;
      xml += `    <lastmod>${pageItem.lastmod}</lastmod>\n`;
      xml += `    <changefreq>${pageItem.changefreq}</changefreq>\n`;
      xml += `    <priority>${pageItem.priority}</priority>\n`;
      xml += '  </url>\n';
    }

    xml += '</urlset>';

    res.set('Content-Type', 'application/xml');
    res.send(xml);

    setCache(cacheKey, xml, 60 * 60 * 1000); // 1 hour cache
  } catch (error) {
    console.error('Error generating static sitemap:', error);
    res
      .status(500)
      .set('Content-Type', 'application/xml')
      .send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>'
      );
  }
};

/**
 * /sitemap/series/:page.xml
 * Manga series sitemap, chunked into 5000 items per page.
 */
const sitemapSeries = async (req, res) => {
  try {
    const siteUrl = getSiteUrl(req);
    const page = parsePageParam(req.params.page);
    const cacheKey = `sitemap:series:${siteUrl}:${page}`;
    const cached = getCache(cacheKey);
    if (cached) {
      res.set('Content-Type', 'application/xml');
      return res.send(cached);
    }

    const safeLimit = ITEMS_PER_PAGE;
    const safeOffset = (page - 1) * safeLimit;

    const [rows] = await db.execute(`
      SELECT slug, updated_at 
      FROM manga 
      WHERE slug IS NOT NULL AND slug != ''
      ORDER BY id ASC
      LIMIT ${safeLimit} OFFSET ${safeOffset}
    `);

    if (page > 1 && (!rows || rows.length === 0)) {
      res.status(404).set('Content-Type', 'application/xml');
      return res.send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>'
      );
    }

    const now = formatDate();
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

    for (const manga of rows) {
      const lastmod = formatDate(manga.updated_at || now);
      const loc = `${siteUrl}/komik/${escapeXml(encodeURIComponent(manga.slug))}`;

      xml += '  <url>\n';
      xml += `    <loc>${loc}</loc>\n`;
      xml += `    <lastmod>${lastmod}</lastmod>\n`;
      xml += '    <changefreq>weekly</changefreq>\n';
      xml += '    <priority>0.8</priority>\n';
      xml += '  </url>\n';
    }

    xml += '</urlset>';

    res.set('Content-Type', 'application/xml');
    res.send(xml);

    setCache(cacheKey, xml, 10 * 60 * 1000); // 10 minutes cache
  } catch (error) {
    console.error('Error generating series sitemap:', error);
    res
      .status(500)
      .set('Content-Type', 'application/xml')
      .send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>'
      );
  }
};

/**
 * /sitemap/chapter/:page.xml
 * Chapter sitemap, chunked into 5000 items per page.
 */
const sitemapChapters = async (req, res) => {
  try {
    const siteUrl = getSiteUrl(req);
    const page = parsePageParam(req.params.page);
    const cacheKey = `sitemap:chapter:${siteUrl}:${page}`;
    const cached = getCache(cacheKey);
    if (cached) {
      res.set('Content-Type', 'application/xml');
      return res.send(cached);
    }

    const safeLimit = ITEMS_PER_PAGE;
    const safeOffset = (page - 1) * safeLimit;

    const [rows] = await db.execute(`
      SELECT c.slug, c.updated_at
      FROM chapters c
      WHERE c.slug IS NOT NULL AND c.slug != ''
      ORDER BY c.id ASC
      LIMIT ${safeLimit} OFFSET ${safeOffset}
    `);

    if (page > 1 && (!rows || rows.length === 0)) {
      res.status(404).set('Content-Type', 'application/xml');
      return res.send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>'
      );
    }

    const now = formatDate();
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

    for (const chapter of rows) {
      const lastmod = formatDate(chapter.updated_at || now);
      const loc = `${siteUrl}/view/${escapeXml(encodeURIComponent(chapter.slug))}`;

      xml += '  <url>\n';
      xml += `    <loc>${loc}</loc>\n`;
      xml += `    <lastmod>${lastmod}</lastmod>\n`;
      xml += '    <changefreq>monthly</changefreq>\n';
      xml += '    <priority>0.6</priority>\n';
      xml += '  </url>\n';
    }

    xml += '</urlset>';

    res.set('Content-Type', 'application/xml');
    res.send(xml);

    setCache(cacheKey, xml, 10 * 60 * 1000); // 10 minutes cache
  } catch (error) {
    console.error('Error generating chapters sitemap:', error);
    res
      .status(500)
      .set('Content-Type', 'application/xml')
      .send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>'
      );
  }
};

const sitemapStats = async (req, res) => {
  try {
    const [mangaCount] = await db.execute(`
      SELECT COUNT(*) as count FROM manga WHERE slug IS NOT NULL AND slug != ''
    `);

    const [chapterCount] = await db.execute(`
      SELECT COUNT(*) as count FROM chapters WHERE slug IS NOT NULL AND slug != ''
    `);

    const totalSeries = Number(mangaCount[0]?.count) || 0;
    const totalChapters = Number(chapterCount[0]?.count) || 0;
    const seriesSitemaps = Math.max(1, Math.ceil(totalSeries / ITEMS_PER_PAGE));
    const chapterSitemaps = Math.max(1, Math.ceil(totalChapters / ITEMS_PER_PAGE));
    const staticPages = getStaticPages(getSiteUrl(req)).length;

    res.json({
      status: true,
      data: {
        static_pages: staticPages,
        manga_pages: totalSeries,
        chapter_pages: totalChapters,
        total_urls: staticPages + totalSeries + totalChapters,
        sitemaps: {
          items_per_page: ITEMS_PER_PAGE,
          static: 1,
          series: seriesSitemaps,
          chapter: chapterSitemaps,
          total_sitemaps: 1 + seriesSitemaps + chapterSitemaps,
        },
      },
    });
  } catch (error) {
    console.error('Error getting sitemap stats:', error);
    res.status(500).json({ status: false, error: 'Internal server error' });
  }
};

module.exports = {
  robots,
  sitemapIndex,
  sitemapMain: sitemapIndex, // alias for backwards compatibility
  sitemapStatic,
  sitemapSeries,
  sitemapManga: sitemapSeries, // alias for backwards compatibility
  sitemapChapters,
  sitemapStats,
};
