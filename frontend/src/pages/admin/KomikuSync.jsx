import { useEffect, useMemo, useRef, useState } from 'react';
import { CloudDownload, RefreshCw, Search, Play, Square } from 'lucide-react';
import { apiClient } from '../../utils/api';

const pretty = (obj) => {
  try {
    return JSON.stringify(obj, null, 2);
  } catch {
    return String(obj);
  }
};

export default function KomikuSync() {
  const [mode, setMode] = useState('delta'); // delta | full
  const [slug, setSlug] = useState('');
  const [chapterSlug, setChapterSlug] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedType, setFeedType] = useState('all'); // all | manga | manhua | manhwa
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [withImages, setWithImages] = useState(true);
  const [feed, setFeed] = useState([]);
  const [selected, setSelected] = useState(() => new Set());
  const [feedLoading, setFeedLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [queueProgress, setQueueProgress] = useState(null);
  const [startPage, setStartPage] = useState(1);
  const [endPage, setEndPage] = useState(5);
  const stopRequestedRef = useRef(false);

  const selectedSlugs = useMemo(() => Array.from(selected), [selected]);

  const run = async (fn) => {
    setBusy(true);
    setError(null);
    setQueueProgress(null);
    try {
      const res = await fn();
      setResult(res);
    } catch (e) {
      setError(e?.message || String(e));
    } finally {
      setBusy(false);
    }
  };

  const syncMangaQueue = async (mangaSlug, { totalManga = 1, mangaIndex = 0, pageInfo = null } = {}) => {
    const chaptersResult = [];

    setQueueProgress({
      status: 'running',
      totalManga,
      processedManga: mangaIndex,
      currentMangaSlug: mangaSlug,
      totalChapters: 0,
      currentChapterIndex: 0,
      currentChapterSlug: null,
      stage: 'fetch_manga_init',
      ...(pageInfo ? { pageInfo } : {}),
    });

    const initBatchSize = mode === 'full' ? 100 : 50;
    let batchOffset = 0;
    let totalChapters = 0;
    let processedChapters = 0;
    let currentMangaId = null;
    let currentMangaCreated = null;
    let hasMore = true;

    while (hasMore) {
      const init = await apiClient.syncKomikuMangaInit(mangaSlug, {
        mode,
        withImages,
        offset: batchOffset,
        limit: initBatchSize,
      });

      currentMangaId = init?.mangaId ?? currentMangaId;
      currentMangaCreated = init?.mangaCreated ?? currentMangaCreated;

      const plannedBatch = Array.isArray(init?.chapters) ? init.chapters : [];
      totalChapters =
        init?.pagination?.totalChapters ??
        Math.max(totalChapters, processedChapters + plannedBatch.length);

      setQueueProgress((prev) => ({
        ...prev,
        totalChapters,
        currentChapterIndex: processedChapters,
        currentChapterSlug: null,
        stage: 'sync_chapters',
      }));

      for (let i = 0; i < plannedBatch.length; i++) {
        const ch = plannedBatch[i];
        setQueueProgress((prev) => ({
          ...prev,
          currentChapterIndex: processedChapters + i + 1,
          totalChapters,
          currentChapterSlug: ch.slug,
          stage: withImages ? 'fetch_and_save_chapter_images' : 'sync_chapter_only',
        }));

        if (withImages) {
          try {
            const imgRes = await apiClient.syncKomikuChapterImages(mangaSlug, ch.slug, {
              chapterTitle: ch.title,
              chapterNumber: ch.chapterNumber,
            });
            chaptersResult.push({
              status: true,
              chapterId: imgRes.chapterId,
              chapterSlug: ch.slug,
              imagesCount: imgRes.imagesCount,
              imagesInserted: imgRes.imagesInserted,
            });
          } catch (chErr) {
            chaptersResult.push({
              status: false,
              chapterSlug: ch.slug,
              error: chErr?.message || String(chErr),
            });
          }
        } else {
          chaptersResult.push({
            status: true,
            chapterId: ch.chapterId,
            chapterCreated: ch.chapterCreated,
            chapterSlug: ch.slug,
            imagesCount: 0,
          });
        }
      }

      processedChapters += plannedBatch.length;
      hasMore = Boolean(init?.pagination?.hasMore);
      if (hasMore) {
        batchOffset += initBatchSize;
      }
    }

    return {
      status: true,
      source: 'komiku',
      mangaSlug,
      mangaId: currentMangaId,
      mangaCreated: currentMangaCreated,
      chaptersProcessed: chaptersResult.length,
      chapters: chaptersResult,
    };
  };

  const loadFeed = async (targetPage = page, targetType = feedType, targetQ = searchQuery) => {
    setFeedLoading(true);
    setError(null);
    try {
      const res = await apiClient.getKomikuSyncFeed({
        page: targetPage,
        type: targetType,
        q: targetQ,
      });
      const items = Array.isArray(res?.items) ? res.items : [];
      setFeed(items);
      setTotalPages(res?.pagination?.totalPages || 1);
      setTotalItems(res?.pagination?.total || items.length);
    } catch (e) {
      setError(e?.message || String(e));
    } finally {
      setFeedLoading(false);
    }
  };

  useEffect(() => {
    loadFeed(page, feedType, searchQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, feedType]);

  const toggleSelect = (itemSlug) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(itemSlug)) next.delete(itemSlug);
      else next.add(itemSlug);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelected(new Set(feed.map((i) => i.slug).filter(Boolean)));
  };

  const clearSelection = () => setSelected(new Set());

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadFeed(1, feedType, searchQuery);
  };

  const handleSyncPageRange = async () => {
    const sPage = Math.max(1, parseInt(startPage, 10) || 1);
    const ePage = Math.max(sPage, parseInt(endPage, 10) || sPage);
    stopRequestedRef.current = false;

    await run(async () => {
      const syncedPages = [];
      let totalSyncedManga = 0;

      for (let p = sPage; p <= ePage; p++) {
        if (stopRequestedRef.current) break;

        const pageInfo = { currentPage: p, startPage: sPage, endPage: ePage };
        setQueueProgress({
          status: 'running',
          totalManga: 0,
          processedManga: 0,
          currentMangaSlug: '-',
          totalChapters: 0,
          currentChapterIndex: 0,
          currentChapterSlug: null,
          stage: `fetch_feed_page_${p}`,
          pageInfo,
        });

        const feedRes = await apiClient.getKomikuSyncFeed({
          page: p,
          type: feedType,
          q: searchQuery,
        });
        const items = Array.isArray(feedRes?.items) ? feedRes.items : [];
        const pageResults = [];

        for (let i = 0; i < items.length; i++) {
          if (stopRequestedRef.current) break;
          const item = items[i];
          try {
            const res = await syncMangaQueue(item.slug, {
              totalManga: items.length,
              mangaIndex: i,
              pageInfo,
            });
            pageResults.push(res);
            totalSyncedManga++;
          } catch (mangaErr) {
            pageResults.push({
              status: false,
              mangaSlug: item.slug,
              error: mangaErr?.message || String(mangaErr),
            });
          }
        }

        syncedPages.push({
          page: p,
          mangaCount: pageResults.length,
          items: pageResults,
        });
      }

      setQueueProgress((prev) =>
        prev
          ? {
              ...prev,
              status: stopRequestedRef.current ? 'stopped' : 'done',
            }
          : null
      );

      return {
        status: true,
        source: 'komiku',
        stopped: stopRequestedRef.current,
        startPage: sPage,
        endPage: ePage,
        totalSyncedManga,
        pages: syncedPages,
      };
    });
  };

  const handleSyncSelected = async () => {
    if (selectedSlugs.length === 0) return;
    await run(async () => {
      const items = [];
      for (let i = 0; i < selectedSlugs.length; i++) {
        const s = selectedSlugs[i];
        const res = await syncMangaQueue(s, {
          totalManga: selectedSlugs.length,
          mangaIndex: i,
        });
        items.push(res);
      }
      setQueueProgress((prev) =>
        prev ? { ...prev, status: 'done', processedManga: selectedSlugs.length } : null
      );
      return {
        status: true,
        source: 'komiku',
        syncedCount: items.length,
        items,
      };
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <CloudDownload className="h-6 w-6 text-primary-600" />
            Komiku Sync (komiku.to)
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Scrap daftar komik dari API Komiku dan detail manga + chapter + gambar (SSR) ke database lokal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
          >
            <option value="delta">Mode: Delta (Chapter Baru Saja)</option>
            <option value="full">Mode: Full (Semua Chapter)</option>
          </select>

          <label className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={withImages}
              onChange={(e) => setWithImages(e.target.checked)}
              className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            Scrap Gambar Chapter
          </label>
        </div>
      </div>

      {/* Manual Slug & Chapter Sync */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-5 space-y-4 border border-gray-200 dark:border-gray-700">
        <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
          Sync Manual by Slug Komiku
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Slug manga (contoh: 29-to-jk)"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="flex-1 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
            />
            <button
              type="button"
              disabled={busy || !slug.trim()}
              onClick={() =>
                run(async () => {
                  const res = await syncMangaQueue(slug.trim());
                  setQueueProgress((prev) => (prev ? { ...prev, status: 'done', processedManga: 1 } : null));
                  return res;
                })
              }
              className="px-4 py-2 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
            >
              Sync Manga
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Slug chapter (contoh: 29-to-jk-chapter-29)"
              value={chapterSlug}
              onChange={(e) => setChapterSlug(e.target.value)}
              className="flex-1 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
            />
            <button
              type="button"
              disabled={busy || !slug.trim() || !chapterSlug.trim()}
              onClick={() =>
                run(() => apiClient.syncKomikuChapterImages(slug.trim(), chapterSlug.trim()))
              }
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
            >
              Sync Gambar Chapter
            </button>
          </div>
        </div>
      </div>

      {/* Sync Range Halaman (Start Page - End Page) */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-5 space-y-4 border border-gray-200 dark:border-gray-700">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
              Sync Massal per Range Halaman
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Scrap otomatis seluruh komik dari Start Page sampai End Page (mengikuti filter Tipe &amp; Pencarian di bawah).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
              Start Page
            </label>
            <input
              type="number"
              min={1}
              value={startPage}
              onChange={(e) => setStartPage(Math.max(1, parseInt(e.target.value, 10) || 1))}
              disabled={busy}
              className="w-28 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
              End Page
            </label>
            <input
              type="number"
              min={startPage}
              value={endPage}
              onChange={(e) => setEndPage(Math.max(1, parseInt(e.target.value, 10) || 1))}
              disabled={busy}
              className="w-28 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
            />
          </div>

          <button
            type="button"
            disabled={busy || endPage < startPage}
            onClick={handleSyncPageRange}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            Sync Page {startPage} – {endPage}
          </button>

          {busy && (
            <button
              type="button"
              onClick={() => {
                stopRequestedRef.current = true;
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700"
            >
              <Square className="h-4 w-4" />
              Stop
            </button>
          )}
        </div>
      </div>

      {/* Queue Progress */}
      {queueProgress && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4 text-sm text-blue-900 dark:text-blue-200 space-y-1">
          <div className="font-semibold flex items-center justify-between">
            <span>
              Progress:{' '}
              {queueProgress.status === 'done'
                ? 'Selesai'
                : queueProgress.status === 'stopped'
                  ? 'Dihentikan'
                  : 'Sedang berjalan...'}
            </span>
            <span>
              {queueProgress.pageInfo && (
                <span className="mr-3 font-mono text-xs bg-blue-100 dark:bg-blue-800/60 px-2 py-0.5 rounded">
                  Page {queueProgress.pageInfo.currentPage} / {queueProgress.pageInfo.endPage}
                </span>
              )}
              Manga {queueProgress.totalManga > 0 ? Math.min(queueProgress.processedManga + 1, queueProgress.totalManga) : 0} / {queueProgress.totalManga}
            </span>
          </div>
          <div>Manga saat ini: <span className="font-mono">{queueProgress.currentMangaSlug}</span></div>
          {queueProgress.totalChapters > 0 && (
            <div>
              Chapter: {queueProgress.currentChapterIndex} / {queueProgress.totalChapters}{' '}
              {queueProgress.currentChapterSlug && (
                <span className="font-mono text-xs">({queueProgress.currentChapterSlug})</span>
              )}
            </div>
          )}
          <div className="text-xs opacity-75">Stage: {queueProgress.stage}</div>
        </div>
      )}

      {/* Feed Browser */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari judul di Komiku..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-gray-100"
              />
            </div>
            <select
              value={feedType}
              onChange={(e) => {
                setFeedType(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
            >
              <option value="all">Semua Tipe</option>
              <option value="manga">Manga</option>
              <option value="manhwa">Manhwa</option>
              <option value="manhua">Manhua</option>
            </select>
            <button
              type="submit"
              disabled={feedLoading}
              className="px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-sm font-medium text-gray-800 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600 inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`h-4 w-4 ${feedLoading ? 'animate-spin' : ''}`} />
              Muat
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Total: {totalItems} komik
            </span>
            <button
              type="button"
              onClick={selectAllVisible}
              className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
            >
              Pilih Semua ({feed.length})
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
            >
              Reset
            </button>
            <button
              type="button"
              disabled={busy || selectedSlugs.length === 0}
              onClick={handleSyncSelected}
              className="px-4 py-1.5 rounded-lg bg-primary-600 text-white text-xs font-semibold hover:bg-primary-700 disabled:opacity-50"
            >
              Sync Terpilih ({selectedSlugs.length})
            </button>
          </div>
        </div>

        <div className="divide-y divide-gray-200 dark:divide-gray-700">
          {feedLoading ? (
            <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">
              Mengambil daftar komik dari Komiku...
            </div>
          ) : feed.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">
              Tidak ada data komik ditemukan.
            </div>
          ) : (
            feed.map((item) => {
              const checked = selected.has(item.slug);
              return (
                <div
                  key={item.slug}
                  className="p-4 flex items-center justify-between gap-4 hover:bg-gray-50 dark:hover:bg-gray-700/40"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(item.slug)}
                      className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                    />
                    {item.cover && (
                      <img
                        src={item.cover}
                        alt={item.title}
                        className="w-11 h-14 object-cover rounded border border-gray-200 dark:border-gray-700 shrink-0"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-gray-900 dark:text-gray-100 truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
                        slug: <span className="font-mono">{item.slug}</span> • {item.type} • {item.status}
                        {item.chapterCount != null && ` • ${item.chapterCount} ch`}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const res = await syncMangaQueue(item.slug);
                        setQueueProgress((prev) =>
                          prev ? { ...prev, status: 'done', processedManga: 1 } : null
                        );
                        return res;
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-primary-600 text-white text-xs font-medium hover:bg-primary-700 disabled:opacity-50 shrink-0"
                  >
                    Sync
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination */}
        <div className="p-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between text-sm">
          <button
            type="button"
            disabled={feedLoading || page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 disabled:opacity-50"
          >
            Prev
          </button>
          <span className="text-gray-600 dark:text-gray-400">
            Halaman {page} dari {totalPages}
          </span>
          <button
            type="button"
            disabled={feedLoading || page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>

      {/* Error & Result */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 text-sm text-red-700 dark:text-red-300">
          <strong>Error:</strong> {error}
        </div>
      )}

      {result && (
        <div className="bg-gray-900 text-gray-100 rounded-xl p-4 overflow-auto max-h-96 text-xs font-mono">
          <pre>{pretty(result)}</pre>
        </div>
      )}
    </div>
  );
}
