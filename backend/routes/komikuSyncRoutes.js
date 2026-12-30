const express = require('express');
const { authenticateToken } = require('../middlewares/auth');
const requireAdmin = require('../middlewares/requireAdmin');
const KomikuSyncController = require('../controllers/KomikuSyncController');

const router = express.Router();

router.get('/feed', authenticateToken, requireAdmin, KomikuSyncController.listFeed);
router.post('/manga/:slug', authenticateToken, requireAdmin, KomikuSyncController.syncMangaBySlug);
router.post('/manga/:slug/init', authenticateToken, requireAdmin, KomikuSyncController.syncMangaInit);
router.post(
  '/manga/:slug/chapter/:chapterSlug/images',
  authenticateToken,
  requireAdmin,
  KomikuSyncController.syncChapterImages
);

module.exports = router;
