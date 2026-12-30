import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  ArrowLeft,
  Home,
  Play,
  Star,
  Eye,
  Bookmark,
  Search,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Share2,
  ExternalLink,
  Heart,
  ListChecks,
  Download,
  Loader2,
  Crown,
  Lock,
  BookOpen,
  ThumbsUp,
  Copy,
  X,
  CheckCircle,
  Check,
  Sparkles,
  Plus,
  FolderPlus,
} from 'lucide-react';
import {
  WhatsappShareButton,
  TelegramShareButton,
  TwitterShareButton,
  WhatsappIcon,
  TelegramIcon,
  TwitterIcon,
} from 'react-share';
import LazyImage from '../components/LazyImage';
import { API_BASE_URL, apiClient, getImageUrl } from '../utils/api';
import AdBanner from '../components/AdBanner';
import { useAds } from '../hooks/useAds';
import { useAuth } from '../contexts/AuthContext';
import CommentSection from '../components/CommentSection';
import { toast } from 'react-toastify';
import discordIcon from '../assets/discord.svg';
import { downloadChapterPdf } from '../utils/downloadChapterPdf';
import LoginModal from '../components/LoginModal';
import { useChapterAccess } from '../hooks/useChapterAccess';
import { requiresChapterLogin, isLatestChapterInList } from '../utils/chapterAccess';
import BottomNavigation from '../components/BottomNavigation';
import LiveChatWidget from '../components/LiveChatWidget';
import { getReadChapterSlugs } from '../utils/historyManager';

import { REACTION_OPTIONS, emptyReactionCounts, sumReactionCounts } from '../constants/reactions';

const MangaDetail = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { loginOpen, openChapter, handleLoginSuccess, closeLogin } = useChapterAccess();
  const [manga, setManga] = useState(null);
  const [bookmarked, setBookmarked] = useState(false);
  const [bookmarkChecking, setBookmarkChecking] = useState(false);
  const [readlistPickerOpen, setReadlistPickerOpen] = useState(false);
  const [readlistsForPicker, setReadlistsForPicker] = useState([]);
  const [readlistsPickerLoading, setReadlistsPickerLoading] = useState(false);
  const [readlistAddSubmitting, setReadlistAddSubmitting] = useState(null);
  const [newReadlistTitle, setNewReadlistTitle] = useState('');
  const [creatingNewReadlist, setCreatingNewReadlist] = useState(false);
  const [sharePopupOpen, setSharePopupOpen] = useState(false);

  const [activeTab, setActiveTab] = useState('chapters'); // 'chapters', 'rekomendasi'
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const [recommendedManga, setRecommendedManga] = useState([]);
  const [recommendedLoading, setRecommendedLoading] = useState(false);

  const [searchChapter, setSearchChapter] = useState('');
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortOrder, setSortOrder] = useState('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [downloadingChapterSlug, setDownloadingChapterSlug] = useState(null);
  const [readChapterSlugs, setReadChapterSlugs] = useState(new Set());

  const [mangaReactionData, setMangaReactionData] = useState(() => emptyReactionCounts());
  const [selectedMangaReaction, setSelectedMangaReaction] = useState(null);
  const [mangaReactionLoading, setMangaReactionLoading] = useState(false);

  useEffect(() => {
    if (!slug) return undefined;
    let cancelled = false;
    setMangaReactionLoading(true);
    apiClient
      .getVotes(slug)
      .then((res) => {
        if (cancelled || !res?.status || !res.data) return;
        setMangaReactionData({ ...emptyReactionCounts(), ...res.data });
        setSelectedMangaReaction(res.userVote ?? res.userReaction ?? null);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setMangaReactionLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const handleMangaReaction = async (reactionType) => {
    if (!slug) return;
    setMangaReactionLoading(true);
    try {
      const result = await apiClient.submitVote(slug, reactionType);
      if (result?.status) {
        const refresh = await apiClient.getVotes(slug);
        if (refresh?.status && refresh.data) {
          setMangaReactionData({ ...emptyReactionCounts(), ...refresh.data });
          setSelectedMangaReaction(refresh.userVote ?? refresh.userReaction ?? null);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setMangaReactionLoading(false);
    }
  };

  const itemsPerPage = 10;

  const { ads: chapterTopAds } = useAds('chapter-top');
  const { ads: listChapterAds } = useAds('list-chapter');
  const { ads: topUpvoteAds } = useAds('top-upvote');

  const discordInviteUrl = 'https://discord.gg/dgC22PSm9h';
  const donateUrl = 'https://saweria.co/KomikNesia';

  useEffect(() => {
    setReadChapterSlugs(getReadChapterSlugs());
  }, []);

  useEffect(() => {
    const fetchMangaDetail = async () => {
      try {
        setLoading(true);
        setError(null);

        const result = await apiClient.request(`/comic/${slug}`);

        if (result && result.status && result.data) {
          setManga(result.data);
          generateChapters(result.data);
        } else {
          throw new Error('Manga tidak ditemukan atau data tidak valid');
        }
      } catch (err) {
        console.error('Error fetching manga:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (slug) {
      fetchMangaDetail();
    }
  }, [slug]);

  useEffect(() => {
    if (activeTab === 'rekomendasi' && manga) {
      const fetchRecommended = async () => {
        try {
          setRecommendedLoading(true);
          const firstGenre = manga.genres?.[0]?.name;
          const res = await apiClient.getContents({
            per_page: 30,
            genre: firstGenre || undefined,
            orderBy: 'Update',
          });
          if (res.status && Array.isArray(res.data)) {
            const filtered = res.data.filter((item) => item.slug !== slug);
            // Fisher-Yates shuffle to randomize recommendations on each load/toggle
            const shuffled = [...filtered].sort(() => 0.5 - Math.random());
            setRecommendedManga(shuffled.slice(0, 12));
          }
        } catch (err) {
          console.error('Error fetching recommended manga:', err);
        } finally {
          setRecommendedLoading(false);
        }
      };
      fetchRecommended();
    }
  }, [activeTab, manga, slug]);

  useEffect(() => {
    if (!isAuthenticated || !slug) {
      setBookmarked(false);
      return;
    }
    setBookmarkChecking(true);
    apiClient
      .checkBookmark(slug)
      .then((res) => {
        setBookmarked(res.status && res.bookmarked);
      })
      .catch(() => setBookmarked(false))
      .finally(() => setBookmarkChecking(false));
  }, [isAuthenticated, slug]);

  useEffect(() => {
    if (!readlistPickerOpen || !isAuthenticated) return undefined;
    let cancelled = false;
    setReadlistsPickerLoading(true);
    apiClient
      .getReadlists()
      .then((res) => {
        if (cancelled) return;
        if (res.status && Array.isArray(res.data)) setReadlistsForPicker(res.data);
        else setReadlistsForPicker([]);
      })
      .catch(() => {
        if (!cancelled) setReadlistsForPicker([]);
      })
      .finally(() => {
        if (!cancelled) setReadlistsPickerLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [readlistPickerOpen, isAuthenticated]);

  const openReadlistPicker = () => {
    if (!isAuthenticated) {
      setLoginOpen(true);
      return;
    }
    setReadlistPickerOpen(true);
  };

  const addMangaToReadlist = async (readlistId) => {
    if (!slug) return;
    setReadlistAddSubmitting(readlistId);
    try {
      const res = await apiClient.addReadlistItems(readlistId, { slugs: [slug] });
      if (res && res.status) {
        const added = Number(res.added) || 0;
        const title =
          readlistsForPicker.find((r) => Number(r.id) === Number(readlistId))?.title || 'readlist';
        if (added > 0) {
          toast.success(`Komik ditambahkan ke "${title}".`);
        } else {
          toast.info('Komik ini sudah ada di readlist tersebut.');
        }
        setReadlistPickerOpen(false);
      } else {
        toast.error(res?.error || 'Gagal menambahkan ke readlist.');
      }
    } catch (err) {
      console.error('Readlist add error:', err);
      toast.error('Gagal menambahkan ke readlist.');
    } finally {
      setReadlistAddSubmitting(null);
    }
  };

  const handleCreateAndAddReadlist = async (e) => {
    e?.preventDefault();
    const t = newReadlistTitle.trim();
    if (!t) {
      toast.error('Nama readlist tidak boleh kosong');
      return;
    }
    setCreatingNewReadlist(true);
    try {
      const createRes = await apiClient.createReadlist({ title: t });
      if (createRes?.status && createRes?.data?.id) {
        const newId = createRes.data.id;
        await apiClient.addReadlistItems(newId, { slugs: [slug] });
        toast.success(`Readlist "${t}" dibuat & komik ditambahkan!`);
        setNewReadlistTitle('');
        setReadlistPickerOpen(false);
      } else {
        toast.error(createRes?.error || 'Gagal membuat readlist');
      }
    } catch (err) {
      console.error('Error creating readlist:', err);
      toast.error('Gagal membuat readlist');
    } finally {
      setCreatingNewReadlist(false);
    }
  };

  const generateChapters = (mangaData) => {
    const chapterList = [];
    if (mangaData.chapters && mangaData.chapters.length > 0) {
      mangaData.chapters.forEach((ch, index) => {
        let uploadedAt = Date.now();
        const timeSource = ch.created_at;

        if (timeSource?.time) {
          const timestamp = timeSource.time;
          const timestampMs = timestamp < 1e12 ? timestamp * 1000 : timestamp;
          const dateFromTimestamp = new Date(timestampMs);
          if (!isNaN(dateFromTimestamp.getTime())) {
            uploadedAt = timestampMs;
          }
        }

        chapterList.push({
          ...ch,
          id: ch.id,
          content_id: ch.content_id,
          number: ch.number,
          title: ch.title || `Chapter ${ch.number}`,
          cover: ch.cover || null,
          thumbnail: ch.cover || ch.thumbnail || mangaData.cover,
          uploadedAt: uploadedAt,
          isNew: index === 0,
          slug: ch.slug,
          views: Number(ch.views || ch.view_count) || 0,
          reaction_count: Number(ch.reaction_count || ch.reactionCount || ch.likes || ch.votes) || 0,
        });
      });
    }
    setChapters(chapterList);
  };

  const formatTimeAgo = (timestamp) => {
    if (!timestamp || isNaN(timestamp)) return 'Tidak diketahui';
    const now = Date.now();
    let diff = now - timestamp;
    if (diff < 0) diff = Math.abs(diff);
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor(diff / (1000 * 60));
    if (days > 0) return `${days} hari lalu`;
    if (hours > 0) return `${hours} jam lalu`;
    if (minutes > 0) return `${minutes} menit lalu`;
    return 'Baru saja';
  };

  const filteredChapters = chapters
    .filter(
      (chapter) =>
        searchChapter === '' ||
        chapter.title.toLowerCase().includes(searchChapter.toLowerCase()) ||
        chapter.number.toString().includes(searchChapter)
    )
    .sort((a, b) => {
      const numA = parseFloat(a.number);
      const numB = parseFloat(b.number);
      return sortOrder === 'asc' ? numA - numB : numB - numA;
    });

  const totalPages = Math.ceil(filteredChapters.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedChapters = filteredChapters.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchChapter, sortOrder]);

  const getPaginationItems = (current, total) => {
    if (total <= 5) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const items = [];
    items.push(1);

    if (current > 3) {
      items.push('ellipsis-1');
    }

    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);

    for (let i = start; i <= end; i++) {
      if (!items.includes(i)) {
        items.push(i);
      }
    }

    if (current < total - 2) {
      items.push('ellipsis-2');
    }

    if (!items.includes(total)) {
      items.push(total);
    }

    return items;
  };

  const handleDownloadChapterPdf = async (chapter, event) => {
    event?.stopPropagation?.();
    if (!chapter?.slug) return;
    setDownloadingChapterSlug(chapter.slug);
    try {
      await downloadChapterPdf({
        slug: chapter.slug,
        mangaTitle: manga?.title,
        chapterNumber: chapter.number,
      });
      toast.success(`PDF Chapter ${chapter.number} berhasil diunduh`);
    } catch (err) {
      console.error('Download chapter PDF error:', err);
      toast.error(err.message || 'Gagal mengunduh chapter PDF');
    } finally {
      setDownloadingChapterSlug(null);
    }
  };

  const toggleBookmark = async () => {
    if (!isAuthenticated) {
      navigate('/akun');
      return;
    }
    if (bookmarkChecking) return;
    setBookmarkChecking(true);
    try {
      const identifier = slug;
      if (bookmarked) {
        await apiClient.removeBookmark(identifier);
        setBookmarked(false);
        setManga((prev) =>
          prev
            ? {
                ...prev,
                bookmark_count: Math.max(0, (Number(prev.bookmark_count) || 0) - 1),
              }
            : prev
        );
      } else {
        await apiClient.addBookmark(identifier);
        setBookmarked(true);
        setManga((prev) =>
          prev
            ? {
                ...prev,
                bookmark_count: (Number(prev.bookmark_count) || 0) + 1,
              }
            : prev
        );
      }
    } catch (err) {
      console.error('Bookmark error:', err);
    } finally {
      setBookmarkChecking(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen nb-dot-bg flex items-center justify-center">
        <div className="nb-card p-8 text-center">
          <Loader2 className="h-10 w-10 animate-spin text-[#6D4AFF] mx-auto mb-3" />
          <p className="text-gray-700 font-bold text-sm">Memuat komik...</p>
        </div>
      </div>
    );
  }

  if (error || !manga) {
    return (
      <div className="min-h-screen nb-dot-bg flex items-center justify-center p-4">
        <div className="nb-card p-8 text-center max-w-md">
          <p className="text-red-600 font-bold mb-4">{error || 'Manga tidak ditemukan'}</p>
          <button
            onClick={() => navigate('/')}
            className="nb-btn-primary px-6 py-2.5 text-sm"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  const siteUrl = typeof window !== 'undefined' ? window.location.origin : 'https://v2.komiknesiaku.com';
  const pageUrl = `${siteUrl}/komik/${slug}`;
  const mangaShareUrl = pageUrl;

  return (
    <div className="min-h-screen nb-dot-bg text-gray-900">
      <Helmet>
        <title>{manga?.title ? `${manga.title} Bahasa Indonesia - KingKomik` : 'KingKomik'}</title>
        <meta name="description" content={`Baca ${manga?.title || 'komik'} Bahasa Indonesia di KingKomik.`} />
        <link rel="canonical" href={pageUrl} />
      </Helmet>

      {/* Header Navigation */}
      <header className="bg-white border-b-2 border-gray-900 fixed top-0 left-0 right-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-3">
            <button
              type="button"
              onClick={() => navigate('/content')}
              className="nb-btn-white p-2"
              title="Kembali ke daftar komik"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="nb-btn-white p-2"
                title="Beranda"
              >
                <Home className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/premium')}
                className="nb-btn-amber p-2"
                title="Premium"
              >
                <Crown className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="pt-20 pb-24 md:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">

          {/* Top Ads Banner */}
          {chapterTopAds.length > 0 && (
            <div>
              <AdBanner ads={chapterTopAds} layout="grid" columns={2} />
            </div>
          )}

          {/* 1. HERO BANNER & POSTER CARD */}
          <div className="nb-card p-5 sm:p-6 relative overflow-hidden">
            <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start gap-6">
              {/* Poster Image */}
              <div className="w-40 sm:w-44 aspect-[3/4] shrink-0 overflow-hidden rounded-2xl border-2 border-gray-900 shadow-nb bg-gray-100">
                <LazyImage
                  src={getImageUrl(manga.cover)}
                  alt={manga.title}
                  className="w-full h-full object-cover block"
                  wrapperClassName="block w-full h-full"
                />
              </div>

              {/* Title & Action Buttons */}
              <div className="flex-1 flex flex-col items-center md:items-start text-center md:text-left justify-between h-full">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-gray-900 mb-2">
                    {manga.title}
                  </h1>
                  {manga.alternative_name && (
                    <p className="text-xs sm:text-sm font-medium text-gray-600 mb-3 line-clamp-2">
                      {manga.alternative_name}
                    </p>
                  )}

                  {/* Badges */}
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-6">
                    <span className="nb-badge bg-[#CAFF33] text-gray-900 shadow-nb-sm">
                      {manga.content_type || 'MANHWA'}
                    </span>
                    <span className="nb-badge bg-[#FFD43B] text-gray-900 shadow-nb-sm">
                      {manga.status || 'ONGOING'}
                    </span>
                  </div>
                </div>

                {/* Main Action Buttons */}
                <div className="w-full flex flex-col gap-2.5 max-w-md">
                  <div className="grid grid-cols-2 gap-2.5 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        if (chapters.length > 0) openChapter(navigate, chapters[chapters.length - 1], false);
                      }}
                      disabled={chapters.length === 0}
                      className="nb-btn-primary px-3 py-3 text-xs disabled:opacity-50"
                    >
                      <Play className="h-4 w-4 shrink-0" />
                      FIRST CHAPTER
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (chapters.length > 0) openChapter(navigate, chapters[0], true);
                      }}
                      disabled={chapters.length === 0}
                      className="nb-btn-lime px-3 py-3 text-xs disabled:opacity-50"
                    >
                      <Play className="h-4 w-4 shrink-0" />
                      LAST CHAPTER
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 w-full">
                    <button
                      type="button"
                      onClick={() => toggleBookmark()}
                      disabled={bookmarkChecking}
                      className={`nb-btn px-4 py-2.5 text-xs ${
                        bookmarked
                          ? 'bg-[#6D4AFF] text-white'
                          : 'bg-[#FBF8F1] text-gray-900 hover:bg-[#CAFF33]'
                      }`}
                    >
                      <Bookmark className={`h-4 w-4 ${bookmarked ? 'fill-current' : ''}`} />
                      {bookmarked ? 'BOOKMARKED' : 'BOOKMARK'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openReadlistPicker()}
                      className="nb-btn-white p-2.5 text-xs"
                    >
                      <ListChecks className="h-4 w-4" />
                      READLIST
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. SECTION LINK ATAS: PREMIUM & SHARE KOMIK */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <button
              type="button"
              onClick={() => navigate('/premium')}
              className="nb-btn-amber w-full py-3 px-3 text-xs sm:text-sm"
            >
              <Crown className="h-5 w-5 text-gray-900 shrink-0" />
              <span>PREMIUM</span>
            </button>

            <button
              type="button"
              onClick={() => setSharePopupOpen(true)}
              className="nb-btn-white w-full py-3 px-3 text-xs sm:text-sm"
            >
              <Share2 className="h-5 w-5 text-[#6D4AFF] shrink-0" />
              <span>SHARE KOMIK</span>
            </button>
          </div>

          {/* 4. DETAIL INFO & REKOMENDASI TAB CARD */}
          <div className="nb-card p-5 sm:p-6 relative">
            {/* Header Tab Switcher */}
            <div className="flex justify-start gap-2.5 mb-6 border-b-2 border-gray-900 pb-4">
              <button
                type="button"
                onClick={() => setActiveTab('chapters')}
                className={`nb-btn px-5 py-2.5 text-xs sm:text-sm ${
                  activeTab === 'chapters'
                    ? 'bg-[#6D4AFF] text-white'
                    : 'bg-[#FBF8F1] text-gray-900 hover:bg-[#CAFF33]'
                }`}
              >
                <BookOpen className="h-4 w-4 inline-block mr-1.5" />
                Detail Info
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('rekomendasi')}
                className={`nb-btn px-5 py-2.5 text-xs sm:text-sm ${
                  activeTab === 'rekomendasi'
                    ? 'bg-[#6D4AFF] text-white'
                    : 'bg-[#FBF8F1] text-gray-900 hover:bg-[#CAFF33]'
                }`}
              >
                <ThumbsUp className="h-4 w-4 inline-block mr-1.5" />
                REKOMENDASI
              </button>
            </div>

            {/* TAB CONTENT 1: DETAIL INFO */}
            {activeTab === 'chapters' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-gray-900 mb-4 flex items-center gap-2">
                    <span className="text-[#6D4AFF]">ℹ️</span> Series Information
                  </h2>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                    {/* Metadata Specs */}
                    <div className="md:col-span-8 space-y-3 text-xs">
                      <div>
                        <span className="block text-[10px] uppercase font-extrabold text-gray-500 tracking-wider">TYPE</span>
                        <span className="font-bold text-gray-900">{manga.content_type || 'Manhwa'}</span>
                      </div>

                      <div>
                        <span className="block text-[10px] uppercase font-extrabold text-gray-500 tracking-wider">STATUS</span>
                        <span className="font-bold text-gray-900 capitalize">{manga.status || 'Ongoing'}</span>
                      </div>

                      {manga.alternative_name && (
                        <div>
                          <span className="block text-[10px] uppercase font-extrabold text-gray-500 tracking-wider">ALTERNATIVE TITLES</span>
                          <span className="font-semibold text-gray-700 line-clamp-2">{manga.alternative_name}</span>
                        </div>
                      )}

                      {manga.author && (
                        <div>
                          <span className="block text-[10px] uppercase font-extrabold text-gray-500 tracking-wider">AUTHORS</span>
                          <span className="font-bold text-gray-900">{manga.author}</span>
                        </div>
                      )}

                      <div>
                        <span className="block text-[10px] uppercase font-extrabold text-gray-500 tracking-wider mb-1.5">GENRES</span>
                        <div className="flex flex-wrap gap-1.5">
                          {manga.genres?.map((g) => (
                            <span
                              key={g.id}
                              onClick={() => navigate(`/content?genre=${encodeURIComponent(g.name)}`)}
                              className="px-2.5 py-1 rounded-lg bg-[#FBF8F1] border-2 border-gray-900 text-gray-900 font-extrabold text-[10px] uppercase cursor-pointer hover:bg-[#CAFF33] transition-all shadow-nb-sm"
                            >
                              {g.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Rating & Views Box */}
                    <div className="md:col-span-4 bg-[#CAFF33] border-2 border-gray-900 rounded-2xl p-4 flex items-center justify-center gap-4 text-center shadow-nb w-full">
                      <div className="flex items-center gap-2">
                        <Star className="h-5 w-5 fill-[#FFD43B] text-gray-900 shrink-0" />
                        <span className="text-lg sm:text-xl font-black text-gray-900 tabular-nums">
                          {manga.rating ? Number(manga.rating).toFixed(1) : '8.8'}
                        </span>
                      </div>
                      <div className="h-6 w-0.5 bg-gray-900/20" />
                      <div className="flex items-center gap-2">
                        <Eye className="h-5 w-5 text-gray-900 shrink-0" />
                        <span className="text-base sm:text-lg font-extrabold text-gray-900 tabular-nums">
                          {(Number(manga.total_views) || 0).toLocaleString('id-ID')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Synopsis Section */}
                <div className="border-t-2 border-gray-900/15 pt-4">
                  <h2 className="font-display text-sm font-extrabold text-gray-900 mb-2 flex items-center gap-2">
                    <span className="text-[#6D4AFF]">≡</span> Synopsis
                  </h2>
                  <div
                    className={`prose prose-sm max-w-none text-gray-700 font-medium leading-relaxed transition-all duration-300 ${
                      synopsisExpanded ? '' : 'line-clamp-3'
                    }`}
                    dangerouslySetInnerHTML={{ __html: manga.sinopsis || 'Tidak ada sinopsis tersedia.' }}
                  />
                  {manga.sinopsis && manga.sinopsis.length > 150 && (
                    <button
                      type="button"
                      onClick={() => setSynopsisExpanded(!synopsisExpanded)}
                      className="mt-2 text-xs font-extrabold text-[#6D4AFF] hover:underline flex items-center gap-1"
                    >
                      {synopsisExpanded ? 'SHOW LESS ▲' : 'SHOW MORE ▼'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* TAB CONTENT 2: REKOMENDASI */}
            {activeTab === 'rekomendasi' && (
              <div className="py-2">
                <div className="mb-6">
                  <h2 className="font-display text-lg font-extrabold text-gray-900">Mirip dengan series ini</h2>
                  <p className="text-xs font-semibold text-gray-600 mt-1">Rekomendasi komik seru dengan genre serupa</p>
                </div>

                {recommendedLoading ? (
                  <div className="py-12 text-center">
                    <Loader2 className="h-8 w-8 animate-spin text-[#6D4AFF] mx-auto mb-2" />
                    <p className="text-gray-600 font-bold text-xs">Memuat komik rekomendasi...</p>
                  </div>
                ) : recommendedManga.length === 0 ? (
                  <p className="text-gray-600 font-semibold text-sm">Tidak ada rekomendasi komik lain saat ini.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 sm:gap-4">
                    {recommendedManga.map((rec) => (
                      <div
                        key={rec.id}
                        onClick={() => navigate(`/komik/${rec.slug}`)}
                        className="nb-card nb-card-hover overflow-hidden cursor-pointer group flex flex-col justify-between"
                      >
                        <div className="relative aspect-[3/4] overflow-hidden border-b-2 border-gray-900 bg-gray-100">
                          <LazyImage
                            src={getImageUrl(rec.cover)}
                            alt={rec.title}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                            wrapperClassName="h-full w-full"
                          />
                        </div>
                        <div className="p-3">
                          <h3 className="font-display text-xs font-bold text-gray-900 line-clamp-2 group-hover:text-[#6D4AFF] transition-colors">
                            {rec.title}
                          </h3>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 5. LIST CHAPTER SECTION */}
          <div>
            {listChapterAds.length > 0 && (
              <div className="mb-6">
                <AdBanner ads={listChapterAds} layout="grid" columns={2} />
              </div>
            )}

            {/* List Chapter Header, Search Bar & Sort Toggle */}
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 nb-card p-4">
              <h2 className="font-display text-lg font-extrabold text-gray-900 flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-[#6D4AFF]" />
                List Chapter ({chapters.length})
              </h2>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-64">
                  <input
                    type="text"
                    placeholder="Cari Chapter Ex: 99..."
                    value={searchChapter}
                    onChange={(e) => setSearchChapter(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border-2 border-gray-900 rounded-xl bg-[#FBF8F1] focus:bg-white text-gray-900 placeholder:text-gray-500 text-xs font-semibold focus:outline-none"
                  />
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-900" />
                </div>

                <button
                  onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                  className="nb-btn-white p-2.5"
                  title={sortOrder === 'asc' ? 'Urut dari Chapter 1' : 'Urut dari Chapter Terakhir'}
                >
                  {sortOrder === 'asc' ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Chapter List View */}
            <div className="space-y-3">
              {paginatedChapters.map((chapter) => {
                const isLatest = isLatestChapterInList(chapters, chapter.slug);
                const chapterLocked = requiresChapterLogin(chapter, isAuthenticated);
                const isRead = readChapterSlugs.has(chapter.slug) || readChapterSlugs.has(chapter.id);
                const thumbUrl = getImageUrl(chapter.cover || chapter.thumbnail || manga?.cover);

                return (
                  <div
                    key={chapter.id}
                    onClick={() => openChapter(navigate, chapter, isLatest)}
                    className={`rounded-xl border-2 border-gray-900 shadow-nb-sm hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb transition-all duration-150 overflow-hidden group cursor-pointer flex items-center justify-between gap-3 p-3 ${
                      isRead ? 'bg-gray-100 opacity-75' : 'bg-white hover:bg-[#CAFF33]/25'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="relative aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-lg bg-gray-100 border-2 border-gray-900">
                        <LazyImage
                          src={thumbUrl}
                          alt={chapter.title}
                          className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${isRead ? 'opacity-60' : ''}`}
                          wrapperClassName="h-full w-full"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className={`mb-0.5 flex items-center gap-1.5 text-sm sm:text-base transition-colors ${isRead ? 'text-gray-500 font-semibold' : 'text-gray-900 font-extrabold group-hover:text-[#6D4AFF]'}`}>
                          <span className="min-w-0 truncate">{chapter.title}</span>
                          {chapterLocked && <Lock className="h-3.5 w-3.5 text-amber-600" />}
                        </h3>
                        <p className="text-xs font-medium text-gray-500 mb-1">
                          {formatTimeAgo(chapter.uploadedAt)}
                        </p>
                        <div className="flex items-center gap-3 text-xs flex-wrap">
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-600">
                            <Eye className="h-3.5 w-3.5 text-gray-600" />
                            <span>{(Number(chapter.views ?? chapter.view_count) || 0).toLocaleString('id-ID')} lihat</span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#6D4AFF] font-bold">
                            <Sparkles className="h-3.5 w-3.5 text-[#6D4AFF]" />
                            <span>{(Number(chapter.reaction_count ?? chapter.reactionCount ?? chapter.likes ?? chapter.votes) || 0).toLocaleString('id-ID')} reaksi</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                      {isLatest && (
                        <span className="nb-badge bg-[#CAFF33] text-gray-900 shadow-nb-sm">
                          NEW
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => handleDownloadChapterPdf(chapter, e)}
                        disabled={downloadingChapterSlug === chapter.slug}
                        className="nb-btn-amber px-3 py-2 text-xs disabled:opacity-50"
                        title="DOWNLOAD PDF (VIP)"
                      >
                        {downloadingChapterSlug === chapter.slug ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Download className="h-4 w-4" />
                        )}
                        <span className="hidden sm:inline">PDF</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {filteredChapters.length > 0 && totalPages > 1 && (
              <div className="mt-8 flex justify-center items-center gap-2">
                <button
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="nb-btn-white p-2 disabled:opacity-40"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>

                {getPaginationItems(currentPage, totalPages).map((item) => {
                  if (typeof item === 'string') {
                    return (
                      <span key={item} className="px-2 text-xs font-extrabold text-gray-500">
                        ...
                      </span>
                    );
                  }
                  return (
                    <button
                      key={item}
                      onClick={() => setCurrentPage(item)}
                      className={`nb-btn px-3.5 py-1.5 text-xs ${
                        currentPage === item
                          ? 'bg-[#6D4AFF] text-white'
                          : 'bg-white text-gray-900 hover:bg-[#CAFF33]'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}

                <button
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="nb-btn-white p-2 disabled:opacity-40"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            )}
          </div>

          {/* 6. SECTION LINK BAWAH: DISCORD & DONASI */}
          <div className="grid grid-cols-2 gap-2 mt-6 sm:gap-3">
            <a
              href={discordInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/90 backdrop-blur-md px-3 py-3 shadow-md transition-all hover:scale-[1.02] hover:border-white/20 hover:bg-white/10"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#5865F2]">
                <img src={discordIcon} alt="" className="h-4 w-4" aria-hidden />
              </div>
              <span className="text-xs font-bold text-white sm:text-sm">Discord</span>
            </a>

            <a
              href={donateUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/90 backdrop-blur-md px-3 py-3 shadow-md transition-all hover:scale-[1.02] hover:border-white/20 hover:bg-white/10"
            >
              <Heart className="h-5 w-5 text-amber-400 fill-amber-400 shrink-0" />
              <span className="text-xs font-bold text-white sm:text-sm">Donasi</span>
            </a>
          </div>

          {/* 7. REAKSI KOMIK (DI ATAS KOMENTAR) */}
          <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-md shadow-xl">
            <div className="mb-4 text-center">
              <h3 className="text-base sm:text-lg font-bold text-white">Reaksi Komik Ini</h3>
              <p className="mt-0.5 text-xs text-gray-400">
                {sumReactionCounts(mangaReactionData).toLocaleString('id-ID')} reaksi pembaca
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              {REACTION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleMangaReaction(opt.id)}
                  disabled={mangaReactionLoading}
                  className={`flex min-w-[4.5rem] flex-col items-center rounded-xl border px-3 py-2.5 transition-all ${
                    selectedMangaReaction === opt.id
                      ? 'border-red-500 bg-red-950/50 ring-2 ring-red-500/60'
                      : 'border-white/10 bg-white/5 hover:border-white/20'
                  } ${mangaReactionLoading ? 'cursor-not-allowed opacity-50' : ''}`}
                >
                  <img
                    src={opt.image}
                    alt={opt.label}
                    className="h-10 w-10 object-contain"
                  />
                  <span className="mt-1 text-[11px] font-medium text-gray-300">
                    {opt.label}
                  </span>
                  <span className="mt-0.5 text-xs font-semibold text-gray-200">
                    {mangaReactionData[opt.id] ?? 0}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* 8. COMMENT SECTION */}
          <div className="mt-8">
            <CommentSection mangaId={manga?.id} externalSlug={slug} />
          </div>

          {/* 9. BOTTOM ADS BANNER */}
          {topUpvoteAds.length > 0 && (
            <div className="mt-8">
              <AdBanner ads={topUpvoteAds} layout="grid" columns={2} />
            </div>
          )}

        </div>
      </main>

      <LoginModal open={loginOpen} onClose={closeLogin} onSuccess={handleLoginSuccess} />

      {/* Modal Popup Bagikan Komik */}
      {sharePopupOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Bagikan Komik Ini"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/10 bg-slate-900 p-5 text-left shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Bagikan Komik Ini</h3>
              <button
                type="button"
                onClick={() => setSharePopupOpen(false)}
                className="rounded-lg p-1.5 text-gray-300 transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Tutup"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mb-4 text-sm text-slate-400">
              Pilih cara membagikan tautan komik ini ke teman atau medsos kamu.
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(mangaShareUrl);
                    toast.success('Link disalin ke clipboard');
                  } catch {
                    toast.error('Gagal menyalin link');
                  }
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-left text-sm font-medium text-white transition-colors hover:bg-white/10"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-600">
                  <Copy className="h-5 w-5" aria-hidden />
                </span>
                <span>Salin tautan</span>
              </button>

              <WhatsappShareButton
                url={mangaShareUrl}
                title={manga?.title ? manga.title : 'KomikNesia'}
                separator=" — "
                className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-left text-sm font-medium text-white transition-colors hover:bg-white/10"
                resetButtonStyle={false}
                onClick={() => setSharePopupOpen(false)}
              >
                <WhatsappIcon size={40} round />
                <span>WhatsApp</span>
              </WhatsappShareButton>

              <TwitterShareButton
                url={mangaShareUrl}
                title={manga?.title ? manga.title : 'KomikNesia'}
                className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-left text-sm font-medium text-white transition-colors hover:bg-white/10"
                resetButtonStyle={false}
                onClick={() => setSharePopupOpen(false)}
              >
                <TwitterIcon size={40} round />
                <span>X (Twitter)</span>
              </TwitterShareButton>

              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(mangaShareUrl);
                    toast.success('Link disalin ke clipboard');
                  } catch {
                    toast.error('Gagal menyalin link');
                  }
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-left text-sm font-medium text-white transition-colors hover:bg-white/10"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-black text-lg font-bold tracking-tight text-white ring-1 ring-white/20" aria-hidden>
                  TT
                </span>
                <span>TikTok</span>
              </button>

              <TelegramShareButton
                url={mangaShareUrl}
                title={manga?.title ? manga.title : 'KomikNesia'}
                className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-left text-sm font-medium text-white transition-colors hover:bg-white/10"
                resetButtonStyle={false}
                onClick={() => setSharePopupOpen(false)}
              >
                <TelegramIcon size={40} round />
                <span>Telegram</span>
              </TelegramShareButton>
            </div>
          </div>
        </div>
      )}

      {/* READLIST PICKER MODAL */}
      {readlistPickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
          onClick={() => setReadlistPickerOpen(false)}
        >
          <div
            className="relative w-full max-w-md bg-gray-900 border border-white/10 rounded-2xl shadow-2xl p-5 flex flex-col max-h-[85vh] text-left"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-red-600/20 text-red-500 border border-red-500/30">
                  <ListChecks className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Simpan ke Readlist</h3>
                  <p className="text-xs text-gray-400 truncate max-w-[240px]">
                    {manga?.title || 'Komik'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReadlistPickerOpen(false)}
                className="rounded-lg p-1.5 text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Tutup"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Buat Readlist Baru */}
            <form onSubmit={handleCreateAndAddReadlist} className="mb-4">
              <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                Buat Readlist Baru
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Nama readlist baru..."
                  value={newReadlistTitle}
                  onChange={(e) => setNewReadlistTitle(e.target.value)}
                  maxLength={100}
                  className="flex-1 rounded-xl bg-white/5 border border-white/10 px-3.5 py-2 text-xs sm:text-sm text-white placeholder-gray-500 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 transition-all"
                />
                <button
                  type="submit"
                  disabled={creatingNewReadlist || !newReadlistTitle.trim()}
                  className="flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white px-3.5 py-2 text-xs font-bold transition-all shadow-md active:scale-95 shrink-0"
                >
                  {creatingNewReadlist ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  <span>Buat</span>
                </button>
              </div>
            </form>

            <div className="border-t border-white/10 pt-3 mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-400">Daftar Readlist Kamu</span>
              <span className="text-xs text-gray-500">{readlistsForPicker.length} readlist</span>
            </div>

            {/* Readlists List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar min-h-[120px] max-h-[260px]">
              {readlistsPickerLoading ? (
                <div className="flex flex-col items-center justify-center py-8 text-gray-400">
                  <Loader2 className="h-6 w-6 animate-spin text-red-500 mb-2" />
                  <p className="text-xs">Memuat readlist...</p>
                </div>
              ) : readlistsForPicker.length === 0 ? (
                <div className="text-center py-8 text-gray-400 bg-white/[0.02] rounded-xl border border-white/5 p-4">
                  <FolderPlus className="h-8 w-8 text-gray-500 mx-auto mb-2" />
                  <p className="text-xs text-gray-300 font-medium">Belum ada readlist</p>
                  <p className="text-[11px] text-gray-500 mt-0.5">Ketik nama di atas untuk membuat readlist pertama.</p>
                </div>
              ) : (
                readlistsForPicker.map((rl) => {
                  const isSubmitting = readlistAddSubmitting === rl.id;
                  return (
                    <button
                      key={rl.id}
                      type="button"
                      onClick={() => addMangaToReadlist(rl.id)}
                      disabled={isSubmitting}
                      className="w-full flex items-center justify-between p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-red-500/40 transition-all text-left group"
                    >
                      <div className="min-w-0 pr-3">
                        <p className="text-xs sm:text-sm font-semibold text-white truncate group-hover:text-red-400 transition-colors">
                          {rl.title}
                        </p>
                        <p className="text-[11px] text-gray-400">
                          {rl.manga_count || 0} komik
                        </p>
                      </div>
                      <div className="shrink-0">
                        {isSubmitting ? (
                          <Loader2 className="h-4 w-4 animate-spin text-red-500" />
                        ) : (
                          <div className="p-1.5 rounded-lg bg-white/10 group-hover:bg-red-600 text-white transition-colors">
                            <Plus className="h-3.5 w-3.5" />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      <BottomNavigation />
      <LiveChatWidget />

      <LoginModal
        open={loginOpen}
        onClose={closeLogin}
        onSuccess={() => handleLoginSuccess(navigate)}
      />
    </div>
  );
};

export default MangaDetail;
