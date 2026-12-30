require('dotenv').config();
const express = require('express');
const {
  fetchBrowseFeed,
  syncMangaDeltaBySlug,
} = require('./controllers/komikuSyncController');

const PORT = Number(process.env.CRON_PORT || 3002);
const INTERVAL_MINUTES = Math.max(1, Number(process.env.KOMIKU_CRON_MINUTES || 30));
const TARGET_PAGE = Math.max(1, Number(process.env.KOMIKU_CRON_PAGE || 1));
const ITEM_DELAY_MS = Math.max(0, Number(process.env.KOMIKU_CRON_DELAY_MS || 500));

const app = express();

let isRunning = false;
let lastRunStartedAt = null;
let lastRunFinishedAt = null;
let nextRunAt = null;
let nextTimer = null;
let lastSummary = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Hitung waktu eksekusi berikutnya sesuai kelipatan menit jam dinding (misal :00 dan :30).
 */
function getNextWallClockMs(intervalMinutes) {
  const now = new Date();
  const intervalMs = intervalMinutes * 60 * 1000;
  const currentEpoch = now.getTime();
  const nextEpoch = Math.ceil((currentEpoch + 1000) / intervalMs) * intervalMs;
  return {
    delayMs: Math.max(1000, nextEpoch - currentEpoch),
    nextIso: new Date(nextEpoch).toISOString(),
  };
}

function scheduleNextRun() {
  if (nextTimer) clearTimeout(nextTimer);
  const { delayMs, nextIso } = getNextWallClockMs(INTERVAL_MINUTES);
  nextRunAt = nextIso;
  nextTimer = setTimeout(() => {
    runKomikuPage1Job('cron').catch(() => {});
  }, delayMs);
  console.log(`[CronKomiku] Jadwal berikutnya: ${nextRunAt}`);
}

async function runKomikuPage1Job(trigger = 'schedule') {
  if (isRunning) {
    console.log(`[CronKomiku] Skip (${trigger}): job sebelumnya masih berjalan.`);
    return { skipped: true, reason: 'already_running' };
  }

  isRunning = true;
  lastRunStartedAt = new Date().toISOString();
  const startMs = Date.now();
  console.log(`[CronKomiku] Mulai sync Komiku page ${TARGET_PAGE} (${trigger}) @ ${lastRunStartedAt}`);

  const summary = {
    trigger,
    page: TARGET_PAGE,
    startedAt: lastRunStartedAt,
    totalItems: 0,
    mangaCreated: 0,
    chaptersSynced: 0,
    errors: [],
  };

  try {
    const feed = await fetchBrowseFeed({ page: TARGET_PAGE });
    const items = Array.isArray(feed?.items) ? feed.items : [];
    summary.totalItems = items.length;
    console.log(`[CronKomiku] Ditemukan ${items.length} komik di page ${TARGET_PAGE}.`);

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item?.slug) continue;

      try {
        const result = await syncMangaDeltaBySlug(item.slug, {
          mode: 'delta',
          withImages: true,
        });

        if (result.mangaCreated) summary.mangaCreated++;
        summary.chaptersSynced += result.chaptersSynced || 0;

        if (result.mangaCreated || result.chaptersSynced > 0) {
          console.log(
            `[CronKomiku] [${i + 1}/${items.length}] ${item.slug}: ` +
              `${result.mangaCreated ? 'BARU, ' : ''}+${result.chaptersSynced} chapter`
          );
        }
      } catch (err) {
        const msg = err?.message || String(err);
        console.error(`[CronKomiku] [${i + 1}/${items.length}] Gagal ${item.slug}:`, msg);
        summary.errors.push({ slug: item.slug, error: msg });
      }

      if (ITEM_DELAY_MS > 0 && i < items.length - 1) {
        await sleep(ITEM_DELAY_MS);
      }
    }
  } catch (err) {
    const msg = err?.message || String(err);
    console.error(`[CronKomiku] Gagal fetch page ${TARGET_PAGE}:`, msg);
    summary.errors.push({ page: TARGET_PAGE, error: msg });
  } finally {
    lastRunFinishedAt = new Date().toISOString();
    summary.finishedAt = lastRunFinishedAt;
    summary.durationMs = Date.now() - startMs;
    lastSummary = summary;
    isRunning = false;

    console.log(
      `[CronKomiku] Selesai dalam ${(summary.durationMs / 1000).toFixed(1)}s | ` +
        `Komik baru: ${summary.mangaCreated} | Chapter baru: ${summary.chaptersSynced} | ` +
        `Error: ${summary.errors.length}`
    );

    scheduleNextRun();
  }

  return summary;
}

app.get('/', (req, res) => {
  res.json({
    status: true,
    service: 'kingkomik-cron-komiku',
    port: PORT,
    intervalMinutes: INTERVAL_MINUTES,
    targetPage: TARGET_PAGE,
    isRunning,
    lastRunStartedAt,
    lastRunFinishedAt,
    nextRunAt,
    lastSummary,
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: true,
    isRunning,
    lastRunStartedAt,
    lastRunFinishedAt,
    nextRunAt,
  });
});

app.post('/run', (req, res) => {
  if (isRunning) {
    return res.status(409).json({
      status: false,
      error: 'Job sedang berjalan',
      lastRunStartedAt,
    });
  }
  runKomikuPage1Job('manual').catch(() => {});
  res.json({
    status: true,
    message: `Sync Komiku page ${TARGET_PAGE} dimulai di background`,
  });
});

app.listen(PORT, () => {
  console.log(
    `[CronKomiku] Server berjalan di port ${PORT} | Jadwal tiap :00 / :${String(INTERVAL_MINUTES).padStart(2, '0')} (page ${TARGET_PAGE})`
  );

  // Jadwalkan eksekusi berikutnya sesuai jam dinding (:00 / :30)
  scheduleNextRun();

  // Opsional: jalankan sekali saat startup jika RUN_ON_START=true (default true)
  if (process.env.RUN_ON_START !== 'false') {
    setTimeout(() => {
      runKomikuPage1Job('startup').catch(() => {});
    }, 5000);
  }
});
