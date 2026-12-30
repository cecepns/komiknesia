import { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  Star,
  Check,
  Eye,
  EyeOff,
} from 'lucide-react';
import { apiClient, getImageUrl } from '../../utils/api';
import LazyImage from '../../components/LazyImage';

const BannerManager = () => {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Manga picker state
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [mangaList, setMangaList] = useState([]);
  const [mangaLoading, setMangaLoading] = useState(false);

  useEffect(() => {
    fetchBanners();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    let cancelled = false;
    const loadManga = async () => {
      setMangaLoading(true);
      try {
        const res = await apiClient.getManga(1, 24, debouncedQuery, '', 'all');
        if (!cancelled) {
          setMangaList(Array.isArray(res?.manga) ? res.manga : []);
        }
      } catch (err) {
        console.error('Error fetching manga for banner:', err);
        if (!cancelled) setMangaList([]);
      } finally {
        if (!cancelled) setMangaLoading(false);
      }
    };
    loadManga();
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  const fetchBanners = async () => {
    try {
      setLoading(true);
      const res = await apiClient.getSettings();
      if (res && Array.isArray(res.hero_banners)) {
        setBanners(res.hero_banners);
      }
    } catch (err) {
      console.error('Error fetching hero banners:', err);
    } finally {
      setLoading(false);
    }
  };

  const saveBanners = async (updatedBanners) => {
    setSaving(true);
    try {
      await apiClient.updateSettings({ hero_banners: updatedBanners });
      setBanners(updatedBanners);
    } catch (err) {
      console.error('Error saving hero banners:', err);
      alert('Gagal menyimpan Banner Slider');
    } finally {
      setSaving(false);
    }
  };

  const isMangaInBanner = (manga) =>
    banners.some((b) => b.slug === manga.slug || b.manga_id === manga.id);

  const handleAddManga = (manga) => {
    if (isMangaInBanner(manga)) return;
    const newBanner = {
      id: `manga_${manga.id}_${Date.now()}`,
      manga_id: manga.id,
      image: manga.thumbnail || manga.cover || '',
      title: manga.title,
      series: String(manga.content_type || 'MANGA').toUpperCase(),
      rating: manga.rating ? Number(manga.rating) : 0,
      slug: manga.slug,
      href: `/komik/${manga.slug}`,
      is_active: true,
    };
    saveBanners([...banners, newBanner]);
  };

  const handleDelete = (index) => {
    if (!confirm('Hapus manga ini dari Banner Slider?')) return;
    const updated = banners.filter((_, i) => i !== index);
    saveBanners(updated);
  };

  const handleToggleActive = (index) => {
    const updated = banners.map((b, i) =>
      i === index ? { ...b, is_active: b.is_active === false } : b
    );
    saveBanners(updated);
  };

  const moveItem = (index, direction) => {
    if (
      (direction === -1 && index === 0) ||
      (direction === 1 && index === banners.length - 1)
    ) {
      return;
    }
    const updated = [...banners];
    const [removed] = updated.splice(index, 1);
    updated.splice(index + direction, 0, removed);
    saveBanners(updated);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            Kelola Slider Banner Home
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Pilih komik/manga dari database untuk ditampilkan sebagai Banner Slider di halaman Home (menggunakan cover manga).
          </p>
        </div>
      </div>

      {/* Manga Picker */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">
            Pilih Manga untuk Banner Slider
          </h3>
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul atau slug manga..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:outline-none"
            />
          </div>
        </div>

        {mangaLoading ? (
          <div className="py-8 text-center text-sm text-gray-500">Memuat daftar manga...</div>
        ) : mangaList.length === 0 ? (
          <div className="py-8 text-center text-sm text-gray-500">
            Tidak ada manga ditemukan. Silakan sync atau tambah manga terlebih dahulu.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-96 overflow-y-auto pr-1">
            {mangaList.map((manga) => {
              const added = isMangaInBanner(manga);
              return (
                <div
                  key={manga.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-14 rounded-lg overflow-hidden bg-gray-200 dark:bg-gray-800 shrink-0">
                      <LazyImage
                        src={getImageUrl(manga.thumbnail || manga.cover)}
                        alt={manga.title}
                        className="w-full h-full object-cover"
                        wrapperClassName="w-full h-full"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                        {manga.title}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate uppercase">
                        {manga.content_type || 'Manga'} • {manga.status || 'Ongoing'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={added || saving}
                    onClick={() => handleAddManga(manga)}
                    className={`shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      added
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 cursor-default'
                        : 'bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50'
                    }`}
                  >
                    {added ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Dipilih
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" />
                        Pilih
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Daftar Banner Slider */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">
            Daftar Banner Slider ({banners.length})
          </h3>
          {saving && (
            <span className="text-xs font-semibold text-primary-600">Menyimpan...</span>
          )}
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500">Memuat banner...</div>
        ) : banners.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">
            Belum ada manga yang dipilih untuk Banner Slider. Pilih manga di atas untuk menambahkannya.
          </div>
        ) : (
          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {banners.map((banner, index) => (
              <div
                key={banner.id || index}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-gray-50 dark:hover:bg-gray-700/30"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span className="text-xs font-bold text-gray-400 w-5 text-center shrink-0">
                    #{index + 1}
                  </span>
                  <div className="w-12 h-16 rounded-lg overflow-hidden bg-gray-200 dark:bg-gray-900 shrink-0">
                    <LazyImage
                      src={getImageUrl(banner.image || banner.cover)}
                      alt={banner.title}
                      className="w-full h-full object-cover"
                      wrapperClassName="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-sm text-gray-900 dark:text-white truncate">
                        {banner.title}
                      </h4>
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300 uppercase">
                        {banner.series || 'MANGA'}
                      </span>
                      {banner.rating > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-500">
                          <Star className="h-3 w-3 fill-amber-400" />
                          {Number(banner.rating).toFixed(1)}
                        </span>
                      )}
                      {banner.is_active === false && (
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                          NONAKTIF
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-1">
                      <ExternalLink className="h-3 w-3" />
                      <span>{banner.href || `/komik/${banner.slug}`}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => moveItem(index, -1)}
                    disabled={index === 0 || saving}
                    className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40"
                    title="Geser ke atas"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(index, 1)}
                    disabled={index === banners.length - 1 || saving}
                    className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40"
                    title="Geser ke bawah"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(index)}
                    disabled={saving}
                    className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                    title={banner.is_active === false ? 'Aktifkan' : 'Nonaktifkan'}
                  >
                    {banner.is_active === false ? (
                      <EyeOff className="h-4 w-4 text-gray-400" />
                    ) : (
                      <Eye className="h-4 w-4 text-emerald-500" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(index)}
                    disabled={saving}
                    className="p-2 rounded-lg border border-red-200 dark:border-red-900/40 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                    title="Hapus"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default BannerManager;
