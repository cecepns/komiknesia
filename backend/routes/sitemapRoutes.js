const router = require('express').Router();
const SitemapController = require('../controllers/SitemapController');

// Public robots + sitemap index
router.get('/robots.txt', SitemapController.robots);
router.get('/sitemap.xml', SitemapController.sitemapIndex);
router.get('/sitemap-index.xml', SitemapController.sitemapIndex);

// Static sitemaps (/sitemap/static/1.xml)
router.get('/sitemap/static/:page.xml', SitemapController.sitemapStatic);
router.get('/sitemap/static/:page', SitemapController.sitemapStatic);
router.get('/sitemap/static', (req, res) => res.redirect(301, '/sitemap/static/1.xml'));

// Series sitemaps (/sitemap/series/1.xml, 2.xml, ...)
router.get('/sitemap/series/:page.xml', SitemapController.sitemapSeries);
router.get('/sitemap/series/:page', SitemapController.sitemapSeries);
router.get('/sitemap/series', (req, res) => res.redirect(301, '/sitemap/series/1.xml'));

// Chapter sitemaps (/sitemap/chapter/1.xml, 2.xml, ...)
router.get('/sitemap/chapter/:page.xml', SitemapController.sitemapChapters);
router.get('/sitemap/chapter/:page', SitemapController.sitemapChapters);
router.get('/sitemap/chapter', (req, res) => res.redirect(301, '/sitemap/chapter/1.xml'));

// Plural route aliases (/sitemap/chapters/:page.xml)
router.get('/sitemap/chapters/:page.xml', SitemapController.sitemapChapters);
router.get('/sitemap/chapters/:page', SitemapController.sitemapChapters);
router.get('/sitemap/chapters', (req, res) => res.redirect(301, '/sitemap/chapter/1.xml'));

// Backward compatibility redirects for legacy sitemap paths
router.get('/sitemap-manga.xml', (req, res) => res.redirect(301, '/sitemap/series/1.xml'));
router.get('/sitemap-chapters.xml', (req, res) => res.redirect(301, '/sitemap/chapter/1.xml'));

// API stats
router.get('/api/sitemap/stats', SitemapController.sitemapStats);

module.exports = router;
