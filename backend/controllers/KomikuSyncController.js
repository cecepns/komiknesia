/* global require, module, process */
const axios = require('axios');
const cheerio = require('cheerio');
const db = require('../db');
const { refreshMangaChapterActivity } = require('../utils/chapterRelease');
const { invalidateContentsCaches } = require('./ContentsController');

const KOMIKU_ORIGIN = (process.env.KOMIKU_ORIGIN || 'https://komiku.to').replace(/\/+$/, '');
const SOURCE = 'komiku';

const http = axios.create({
  timeout: 30000,
  headers: {
    'User-Agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
    'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
    Referer: `${KOMIKU_ORIGIN}/`,
  },
});

function cleanText(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

function slugify(text) {
  return cleanText(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeStatus(raw) {
  const s = cleanText(raw).toLowerCase();
  if (s.includes('tamat') || s.includes('complete')) return 'completed';
  if (s.includes('hiatus')) return 'hiatus';
  return 'ongoing';
}

function normalizeContentType(raw) {
  const s = cleanText(raw).toLowerCase();
  if (s.includes('manhwa') || s.includes('webtoon')) return 'manhwa';
  if (s.includes('manhua')) return 'manhua';
  if (s.includes('comic') || s.includes('komik')) return 'manga';
  if (s.includes('manga')) return 'manga';
  return 'manga';
}

function extractChapterNumber(rawTitleOrSlug) {
  const str = cleanText(rawTitleOrSlug);
  const m =
    str.match(/chapter[\s_-]*([\d]+(?:\.[\d]+)?)/i) ||
    str.match(/ch[\s._-]*([\d]+(?:\.[\d]+)?)/i) ||
    str.match(/([\d]+(?:\.[\d]+)?)\s*$/);
  return m ? m[1] : '0';
}

function extractCoverFromApiItem(item) {
  const variants = item?.thumbnail?.variants;
  if (variants && typeof variants === 'object') {
    const keys = Object.keys(variants);
    if (keys.length > 0) {
      return variants[keys[keys.length - 1]] || variants[keys[0]];
    }
  }
  return item?.thumbnail?.url || item?.cover || null;
}

async function fetchBrowseFeed({ page = 1, q = '', letter = '', type = '' } = {}) {
  const params = new URLSearchParams();
  params.set('page', String(Math.max(1, parseInt(page, 10) || 1)));
  if (q && cleanText(q)) params.set('q', cleanText(q));
  if (letter && cleanText(letter)) params.set('letter', cleanText(letter));
  if (type && cleanText(type) && type !== 'all') params.set('type', cleanText(type));

  const url = `${KOMIKU_ORIGIN}/api/browse/a-z?${params.toString()}`;
  const { data } = await http.get(url, {
    headers: { Accept: 'application/json' },
  });

  const rawItems = Array.isArray(data?.items) ? data.items : [];
  const total = Number(data?.total || rawItems.length);
  const perPage = Number(data?.per_page || 24);
  const currentPage = Number(data?.page || page || 1);
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, perPage)));

  const items = rawItems.map((item) => ({
    id: item.id,
    slug: item.slug,
    title: cleanText(item.title),
    cover: extractCoverFromApiItem(item),
    type: item.type?.name || item.type?.slug || 'Manga',
    status: item.status?.name || item.status?.slug || 'Ongoing',
    genres: Array.isArray(item.genres)
      ? item.genres.map((g) => ({ name: g.name, slug: g.slug }))
      : [],
    latestChapter: item.latest_chapter?.number ?? null,
    latestChapterSlug: item.latest_chapter?.slug || null,
    chapterCount: item.stats?.chapter_count ?? null,
    rating: item.stats?.rating_avg ?? null,
    url: `${KOMIKU_ORIGIN}/manga/${item.slug}`,
  }));

  return {
    items,
    pagination: {
      page: currentPage,
      perPage,
      total,
      totalPages,
    },
  };
}

async function fetchKomikuMangaDetail(slug) {
  const targetSlug = cleanText(slug).replace(/^\/+|\/+$/g, '');
  const url = `${KOMIKU_ORIGIN}/manga/${encodeURIComponent(targetSlug)}`;
  const { data: html } = await http.get(url);
  const $ = cheerio.load(html);

  let title = cleanText($('h1#comic-title').first().text());
  if (!title) {
    title = cleanText($('h1').first().text());
  }
  title = title.replace(/^Komik\s+/i, '').trim() || targetSlug;

  const alternativeName =
    cleanText($('[data-alt-titles] span').first().text()) || null;

  let synopsis =
    cleanText($('[data-summary-text]').first().text()) ||
    cleanText($('meta[name="description"]').attr('content')) ||
    null;

  const cover =
    $('.comic-cover img').first().attr('src') ||
    $('meta[property="og:image"]').attr('content') ||
    null;

  // Status
  let statusRaw = '';
  $('dt').each((_, el) => {
    const label = cleanText($(el).text()).toLowerCase();
    const dd = $(el).next('dd');
    if (label.includes('status')) {
      statusRaw = cleanText(dd.text());
    }
  });
  if (!statusRaw) {
    statusRaw = cleanText($('main a[href^="/status/"]').first().text());
  }
  const status = normalizeStatus(statusRaw);

  // Content type
  let typeRaw = '';
  $('dt').each((_, el) => {
    const label = cleanText($(el).text()).toLowerCase();
    const dd = $(el).next('dd');
    if (label.includes('tipe') || label.includes('type') || label.includes('jenis')) {
      typeRaw = cleanText(dd.text());
    }
  });
  if (!typeRaw) {
    typeRaw = cleanText($('nav ol li a[href^="/tipe/"]').first().text());
  }
  const contentType = normalizeContentType(typeRaw);

  // Author
  let author = 'Unknown';
  $('dt').each((_, el) => {
    const label = cleanText($(el).text()).toLowerCase();
    const dd = $(el).next('dd');
    if (label.includes('pengarang') || label.includes('author') || label.includes('penulis')) {
      const val = cleanText(dd.text());
      if (val) author = val;
    }
  });

  // Genres scoped to the <dt>Genre</dt> + <dd>
  const genres = [];
  const seenGenreSlugs = new Set();
  $('dt').each((_, el) => {
    const label = cleanText($(el).text()).toLowerCase();
    if (label.includes('genre')) {
      $(el)
        .next('dd')
        .find('a[href^="/genre/"]')
        .each((__, a) => {
          const href = $(a).attr('href') || '';
          const gSlug = href.replace(/^\/genre\//i, '').replace(/\/+$/, '');
          const gName = cleanText($(a).text());
          if (gName && !seenGenreSlugs.has(gSlug || slugify(gName))) {
            seenGenreSlugs.add(gSlug || slugify(gName));
            genres.push({ name: gName, slug: gSlug || slugify(gName) });
          }
        });
    }
  });

  // Chapters
  const chapters = [];
  const seenChapters = new Set();
  $('[data-chapter-list] li.chapter-row a[href], [data-chapter-list] a[href]').each((_, a) => {
    const href = $(a).attr('href') || '';
    const chSlug = href.replace(/^https?:\/\/[^/]+/i, '').replace(/^\/+|\/+$/g, '');
    if (!chSlug || seenChapters.has(chSlug)) return;
    seenChapters.add(chSlug);

    const chTitleRaw = cleanText($(a).find('span').first().text()) || cleanText($(a).text());
    const chapterNumber = extractChapterNumber(chTitleRaw || chSlug);
    const titleText = chTitleRaw ? chTitleRaw.replace(/\s+\d{2}\/\d{2}\/\d{4}$/, '').trim() : `Chapter ${chapterNumber}`;
    const publishedAt = $(a).find('time').attr('datetime') || null;

    chapters.push({
      slug: chSlug,
      title: titleText || `Chapter ${chapterNumber}`,
      chapterNumber,
      publishedAt,
    });
  });

  // Reverse so chapter 1 is synced first (ascending order)
  chapters.reverse();

  return {
    slug: targetSlug,
    title,
    alternativeName,
    author,
    synopsis,
    cover,
    status,
    contentType,
    genres,
    chapters,
  };
}

async function fetchKomikuChapterImages(chapterSlug) {
  const cleanSlug = cleanText(chapterSlug).replace(/^\/+|\/+$/g, '');
  const url = `${KOMIKU_ORIGIN}/${encodeURIComponent(cleanSlug)}`;
  const { data: html } = await http.get(url);
  const $ = cheerio.load(html);

  const images = [];
  const seen = new Set();

  $('[data-reader] [data-page] img, [data-reader] section img').each((_, img) => {
    const src = cleanText(
      $(img).attr('src') || $(img).attr('data-src') || $(img).attr('data-lazy-src')
    );
    if (!src || src.startsWith('data:')) return;
    if (!seen.has(src)) {
      seen.add(src);
      images.push(src);
    }
  });

  return images;
}

async function upsertMangaGenres(mangaId, genres) {
  if (!Array.isArray(genres) || genres.length === 0) return;

  const categoryIds = [];
  for (const g of genres) {
    const name = cleanText(g?.name || g);
    if (!name) continue;
    const gSlug = cleanText(g?.slug) || slugify(name);
    if (!gSlug) continue;

    let [rows] = await db.execute(
      'SELECT id FROM categories WHERE slug = ? OR LOWER(name) = LOWER(?) LIMIT 1',
      [gSlug, name]
    );

    let categoryId = rows[0]?.id;
    if (!categoryId) {
      const [ins] = await db.execute(
        'INSERT INTO categories (name, slug) VALUES (?, ?)',
        [name, gSlug]
      );
      categoryId = ins.insertId;
    }
    if (categoryId && !categoryIds.includes(categoryId)) {
      categoryIds.push(categoryId);
    }
  }

  for (const catId of categoryIds) {
    await db.execute(
      'INSERT IGNORE INTO manga_genres (manga_id, category_id) VALUES (?, ?)',
      [mangaId, catId]
    );
  }
}

async function upsertKomikuMangaRecord(detail) {
  const [existingRows] = await db.execute(
    'SELECT * FROM manga WHERE slug = ? LIMIT 1',
    [detail.slug]
  );

  if (existingRows.length > 0) {
    const existing = existingRows[0];
    await db.execute(
      `UPDATE manga
       SET title = COALESCE(NULLIF(?, ''), title),
           alternative_name = COALESCE(?, alternative_name),
           author = COALESCE(NULLIF(?, 'Unknown'), author),
           synopsis = COALESCE(?, synopsis),
           thumbnail = COALESCE(?, thumbnail),
           content_type = COALESCE(?, content_type),
           status = COALESCE(?, status),
           source = COALESCE(source, ?),
           is_input_manual = 1,
           updated_at = NOW()
       WHERE id = ?`,
      [
        detail.title,
        detail.alternativeName,
        detail.author,
        detail.synopsis,
        detail.cover,
        detail.contentType,
        detail.status,
        SOURCE,
        existing.id,
      ]
    );
    await upsertMangaGenres(existing.id, detail.genres);
    return { mangaId: existing.id, mangaCreated: false };
  }

  const [ins] = await db.execute(
    `INSERT INTO manga (
      title, slug, author, synopsis, category_id, thumbnail, cover_background,
      alternative_name, content_type, country_id, \`release\`, status, rating, color, source, is_input_manual
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      detail.title,
      detail.slug,
      detail.author || 'Unknown',
      detail.synopsis || null,
      null,
      detail.cover || null,
      null,
      detail.alternativeName || null,
      detail.contentType || 'manga',
      null,
      null,
      detail.status || 'ongoing',
      null,
      true,
      SOURCE,
      true,
    ]
  );

  const mangaId = ins.insertId;
  await upsertMangaGenres(mangaId, detail.genres);
  return { mangaId, mangaCreated: true };
}

async function ensureChapterRecord(mangaId, chapterInfo) {
  const chSlug = cleanText(chapterInfo.slug);
  const chNum = cleanText(chapterInfo.chapterNumber || extractChapterNumber(chSlug));
  const chTitle = cleanText(chapterInfo.title || `Chapter ${chNum}`);

  let [rows] = await db.execute(
    'SELECT id FROM chapters WHERE slug = ? LIMIT 1',
    [chSlug]
  );
  if (rows.length > 0) {
    return { chapterId: rows[0].id, chapterCreated: false };
  }

  [rows] = await db.execute(
    'SELECT id FROM chapters WHERE manga_id = ? AND chapter_number = ? LIMIT 1',
    [mangaId, chNum]
  );
  if (rows.length > 0) {
    return { chapterId: rows[0].id, chapterCreated: false };
  }

  const [ins] = await db.execute(
    'INSERT INTO chapters (manga_id, title, chapter_number, slug) VALUES (?, ?, ?, ?)',
    [mangaId, chTitle, chNum, chSlug]
  );
  return { chapterId: ins.insertId, chapterCreated: true };
}

// ============================================================================
// Route Handlers
// ============================================================================

const listFeed = async (req, res) => {
  try {
    const { page = 1, q = '', letter = '', type = '' } = req.query;
    const result = await fetchBrowseFeed({ page, q, letter, type });
    res.json({ status: true, ...result });
  } catch (error) {
    console.error('[KomikuSync] listFeed error:', error?.message || error);
    res.status(502).json({
      status: false,
      error: error?.message || 'Gagal mengambil daftar komik dari Komiku',
    });
  }
};

const syncMangaInit = async (req, res) => {
  try {
    const { slug } = req.params;
    const {
      mode = 'delta',
      withImages = true,
      offset = 0,
      limit = 50,
    } = req.body || {};

    if (!slug) {
      return res.status(400).json({ status: false, error: 'slug is required' });
    }

    const detail = await fetchKomikuMangaDetail(slug);
    const { mangaId, mangaCreated } = await upsertKomikuMangaRecord(detail);

    const [existingChapters] = await db.execute(
      'SELECT id, slug, chapter_number FROM chapters WHERE manga_id = ?',
      [mangaId]
    );
    const existingSlugs = new Set(existingChapters.map((c) => c.slug));
    const existingNums = new Set(existingChapters.map((c) => String(c.chapter_number)));

    let targetChapters = detail.chapters;
    if (mode === 'delta') {
      targetChapters = detail.chapters.filter(
        (c) => !existingSlugs.has(c.slug) && !existingNums.has(String(c.chapterNumber))
      );
    }

    const safeOffset = Math.max(0, parseInt(offset, 10) || 0);
    const safeLimit = Math.max(1, Math.min(200, parseInt(limit, 10) || 50));
    const batch = targetChapters.slice(safeOffset, safeOffset + safeLimit);
    const hasMore = safeOffset + batch.length < targetChapters.length;

    const provisionedChapters = [];
    for (const ch of batch) {
      const { chapterId, chapterCreated } = await ensureChapterRecord(mangaId, ch);
      provisionedChapters.push({
        chapterId,
        chapterCreated,
        slug: ch.slug,
        title: ch.title,
        chapterNumber: ch.chapterNumber,
      });
    }

    await refreshMangaChapterActivity(mangaId);
    invalidateContentsCaches();

    res.json({
      status: true,
      source: SOURCE,
      mangaId,
      mangaCreated,
      manga: {
        id: mangaId,
        title: detail.title,
        slug: detail.slug,
        cover: detail.cover,
        status: detail.status,
        contentType: detail.contentType,
        genresCount: detail.genres.length,
      },
      chapters: provisionedChapters,
      chaptersFullySynced: !withImages && !hasMore,
      pagination: {
        offset: safeOffset,
        limit: safeLimit,
        totalChapters: targetChapters.length,
        hasMore,
      },
      summary: {
        chaptersTotalOnKomiku: detail.chapters.length,
        chaptersPlanned: targetChapters.length,
        chaptersInBatch: provisionedChapters.length,
      },
    });
  } catch (error) {
    console.error('[KomikuSync] syncMangaInit error:', error?.message || error);
    res.status(500).json({
      status: false,
      error: error?.message || 'Gagal sync detail manga Komiku',
    });
  }
};

const syncChapterImages = async (req, res) => {
  try {
    const { slug, chapterSlug } = req.params;
    const { chapterTitle, chapterNumber } = req.body || {};

    if (!slug || !chapterSlug) {
      return res
        .status(400)
        .json({ status: false, error: 'slug and chapterSlug are required' });
    }

    let [mangaRows] = await db.execute('SELECT id FROM manga WHERE slug = ? LIMIT 1', [slug]);
    let mangaId = mangaRows[0]?.id;
    if (!mangaId) {
      const detail = await fetchKomikuMangaDetail(slug);
      const upserted = await upsertKomikuMangaRecord(detail);
      mangaId = upserted.mangaId;
    }

    const { chapterId, chapterCreated } = await ensureChapterRecord(mangaId, {
      slug: chapterSlug,
      title: chapterTitle,
      chapterNumber,
    });

    const images = await fetchKomikuChapterImages(chapterSlug);

    let imagesInserted = 0;
    if (images.length > 0) {
      await db.execute('DELETE FROM chapter_images WHERE chapter_id = ?', [chapterId]);
      for (let i = 0; i < images.length; i++) {
        await db.execute(
          'INSERT INTO chapter_images (chapter_id, image_path, page_number) VALUES (?, ?, ?)',
          [chapterId, images[i], i + 1]
        );
        imagesInserted++;
      }
    }

    await refreshMangaChapterActivity(mangaId);
    invalidateContentsCaches();

    res.json({
      status: true,
      source: SOURCE,
      mangaId,
      chapterId,
      chapterCreated,
      chapterSlug,
      imagesCount: images.length,
      imagesInserted,
    });
  } catch (error) {
    console.error('[KomikuSync] syncChapterImages error:', error?.message || error);
    res.status(500).json({
      status: false,
      error: error?.message || 'Gagal sync gambar chapter Komiku',
    });
  }
};

async function syncMangaDeltaBySlug(slug, { mode = 'delta', withImages = true } = {}) {
  const detail = await fetchKomikuMangaDetail(slug);
  const { mangaId, mangaCreated } = await upsertKomikuMangaRecord(detail);

  const [existingChapters] = await db.execute(
    'SELECT slug, chapter_number FROM chapters WHERE manga_id = ?',
    [mangaId]
  );
  const existingSlugs = new Set(existingChapters.map((c) => c.slug));
  const existingNums = new Set(existingChapters.map((c) => String(c.chapter_number)));

  const targetChapters =
    mode === 'full'
      ? detail.chapters
      : detail.chapters.filter(
          (c) => !existingSlugs.has(c.slug) && !existingNums.has(String(c.chapterNumber))
        );

  const chapterResults = [];
  for (const ch of targetChapters) {
    const { chapterId, chapterCreated } = await ensureChapterRecord(mangaId, ch);
    let imagesCount = 0;
    if (withImages) {
      const images = await fetchKomikuChapterImages(ch.slug);
      if (images.length > 0) {
        await db.execute('DELETE FROM chapter_images WHERE chapter_id = ?', [chapterId]);
        for (let i = 0; i < images.length; i++) {
          await db.execute(
            'INSERT INTO chapter_images (chapter_id, image_path, page_number) VALUES (?, ?, ?)',
            [chapterId, images[i], i + 1]
          );
        }
        imagesCount = images.length;
      }
    }
    chapterResults.push({
      chapterId,
      chapterCreated,
      slug: ch.slug,
      imagesCount,
    });
  }

  await refreshMangaChapterActivity(mangaId);
  invalidateContentsCaches();

  return {
    source: SOURCE,
    mangaId,
    mangaCreated,
    title: detail.title,
    slug: detail.slug,
    chaptersSynced: chapterResults.length,
    chapters: chapterResults,
  };
}

const syncMangaBySlug = async (req, res) => {
  try {
    const { slug } = req.params;
    const { mode = 'delta', withImages = true } = req.body || {};
    const result = await syncMangaDeltaBySlug(slug, { mode, withImages });

    res.json({
      status: true,
      ...result,
    });
  } catch (error) {
    console.error('[KomikuSync] syncMangaBySlug error:', error?.message || error);
    res.status(500).json({
      status: false,
      error: error?.message || 'Gagal sync manga Komiku',
    });
  }
};

module.exports = {
  listFeed,
  syncMangaInit,
  syncChapterImages,
  syncMangaBySlug,
  fetchBrowseFeed,
  syncMangaDeltaBySlug,
};
