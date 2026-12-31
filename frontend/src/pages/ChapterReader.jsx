import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  ArrowLeft,
  Home,
  ChevronLeft,
  ChevronRight,
  List,
  X,
  ChevronUp,
  ChevronDown,
  Play,
  Pause,
  Sparkles,
  Coffee,
  ExternalLink,
  Eye,
  Share2,
  Copy,
  Heart,
  AlertTriangle,
  Settings,
  Download,
  MessageSquare,
  Bookmark,
  Crown,
  Loader2,
} from 'lucide-react';
import {
  WhatsappShareButton,
  TelegramShareButton,
  TwitterShareButton,
  WhatsappIcon,
  TelegramIcon,
  TwitterIcon,
} from 'react-share';
import { toast } from 'react-toastify';
import discordIcon from '../assets/discord.svg';
import creditBanner from '../assets/credit-banner.png';
import LazyImage from '../components/LazyImage';
import { saveToHistory } from '../utils/historyManager';
import { API_BASE_URL, apiClient, getImageUrl } from '../utils/api';
import AdBanner from '../components/AdBanner';
import { useAds } from '../hooks/useAds';
import CommentSection from '../components/CommentSection';
import { useAuth } from '../contexts/AuthContext';
import { REACTION_OPTIONS, emptyReactionCounts, sumReactionCounts } from '../constants/reactions';
import LoginModal from '../components/LoginModal';
import { downloadChapterPdf } from '../utils/downloadChapterPdf';
import {
  requiresChapterLogin,
  normalizeChapterImage,
  isChapterAccessLocked,
  isLatestChapterInList,
  findChapterInList,
} from '../utils/chapterAccess';

/** Kecepatan auto-scroll dalam px/detik per nilai slider (0 = paling pelan). */
const AUTO_SCROLL_PX_PER_SEC = [10, 20, 35, 55, 80, 110, 150, 200, 260];

const ChapterReader = () => {
  const { chapterSlug } = useParams();
  const navigate = useNavigate();
  const [chapterData, setChapterData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showChapterList, setShowChapterList] = useState(false);
  const [currentChapterIndex, setCurrentChapterIndex] = useState(-1);
  const [mangaSlug, setMangaSlug] = useState(null);

  // Settings & Controls States
  const [isControlsVisible, setIsControlsVisible] = useState(false);
  const [showSettingsDrawer, setShowSettingsDrawer] = useState(false);
  const [fitToWidth, setFitToWidth] = useState(false);
  const [readerImageWidth, setReaderImageWidth] = useState(900);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Auto Scroll States
  const [autoScrollEnabled, setAutoScrollEnabled] = useState(false);
  const [autoScrollSpeed, setAutoScrollSpeed] = useState(2);
  const autoScrollTimerRef = useRef(null);
  const autoScrollAccumRef = useRef(0);
  const topRef = useRef(null);
  const commentSectionRef = useRef(null);

  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [loginOpen, setLoginOpen] = useState(false);
  const [pendingChapterSlug, setPendingChapterSlug] = useState(null);
  const isPremiumUser = !!user?.membership_active;

  const discordInviteUrl = 'https://discord.gg/dgC22PSm9h';
  const donateUrl = 'https://saweria.co/KomikNesia';
  const chapterOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://komiknesia.com';
  const chapterShareUrl = chapterSlug ? `${chapterOrigin}/view/${chapterSlug}` : '';
  const [chapterSharePopupOpen, setChapterSharePopupOpen] = useState(false);

  const copyChapterShareLink = async (context = 'default') => {
    if (!chapterShareUrl) return;
    try {
      await navigator.clipboard.writeText(chapterShareUrl);
      if (context === 'tiktok') {
        toast.success('Link disalin. Buka TikTok dan tempel di bio, DM, atau caption.');
      } else {
        toast.success('Tautan chapter berhasil disalin.');
      }
    } catch {
      toast.error('Gagal menyalin. Salin manual: ' + chapterShareUrl);
    }
  };

  const [chapterReactionData, setChapterReactionData] = useState(() => emptyReactionCounts());
  const [selectedChapterReaction, setSelectedChapterReaction] = useState(null);
  const [chapterReactionLoading, setChapterReactionLoading] = useState(false);

  useEffect(() => {
    if (!chapterSlug) return undefined;
    let cancelled = false;
    setChapterReactionLoading(true);
    apiClient
      .getChapterReactions(chapterSlug)
      .then((res) => {
        if (cancelled || !res?.status || !res.data) return;
        setChapterReactionData({ ...emptyReactionCounts(), ...res.data });
        setSelectedChapterReaction(res.userReaction ?? null);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setChapterReactionLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [chapterSlug]);

  const handleChapterReaction = async (reactionType) => {
    if (!chapterSlug) return;
    setChapterReactionLoading(true);
    try {
      const result = await apiClient.submitChapterReaction(chapterSlug, reactionType);
      if (result?.status) {
        const refresh = await apiClient.getChapterReactions(chapterSlug);
        if (refresh?.status && refresh.data) {
          setChapterReactionData({ ...emptyReactionCounts(), ...refresh.data });
          setSelectedChapterReaction(refresh.userReaction ?? null);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setChapterReactionLoading(false);
    }
  };

  const fetchChapterData = useCallback(async () => {
    if (!chapterSlug) return;

    try {
      setLoading(true);
      setError(null);

      const result = await apiClient.request(`/chapters/slug/${chapterSlug}`);

      if (result && result.status && result.data) {
        const chapters = result.data.chapters || [];
        const index = chapters.findIndex((ch) => ch.slug === chapterSlug);
        const currentChapter = index >= 0 ? chapters[index] : null;
        const isLoggedIn = isAuthenticated || !!apiClient.getAuthToken();
        const locked = isChapterAccessLocked(chapters, chapterSlug, isLoggedIn);

        setChapterData({
          ...result.data,
          images: locked ? [] : result.data.images || [],
        });

        const extractedMangaSlug = result.data.content?.slug || result.data.content?.id;
        setMangaSlug(extractedMangaSlug);
        setCurrentChapterIndex(index);

        if (!locked && extractedMangaSlug) {
          try {
            await apiClient.request(`/comic/${extractedMangaSlug}/view`, {
              method: 'POST',
            });
          } catch (viewError) {
            console.warn('Failed to increment view counter:', viewError);
          }
        }

        if (!locked && currentChapter && result.data.content) {
          saveToHistory({
            mangaSlug: extractedMangaSlug,
            mangaTitle: result.data.content.title,
            cover: result.data.content.cover,
            chapterSlug: currentChapter.slug,
            chapterNumber: currentChapter.number || currentChapter.chapter_number || null,
            chapterTitle: currentChapter.title || null,
            chapterCreatedAt: currentChapter.created_at || null,
            isLatestChapter: isLatestChapterInList(chapters, chapterSlug),
          });
        }
      } else {
        throw new Error('Data chapter tidak valid');
      }
    } catch (err) {
      console.error('Error fetching chapter:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [chapterSlug, isAuthenticated]);

  useEffect(() => {
    if (chapterSlug) {
      setCurrentChapterIndex(-1);
      fetchChapterData();
    }
  }, [chapterSlug, fetchChapterData]);

  useEffect(() => {
    if (!chapterSlug) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    setIsControlsVisible(false);
  }, [chapterSlug]);

  const allChapters = chapterData?.chapters || [];
  const mangaData = chapterData?.content || null;

  // Fetch ads for manga-detail-top and manga-detail-bottom
  const { ads: mangaDetailTopAds } = useAds('manga-detail-top');
  const { ads: mangaDetailBottomAds } = useAds('manga-detail-bottom');

  const handlePrevChapter = () => {
    if (currentChapterIndex < allChapters.length - 1) {
      const prevChapter = allChapters[currentChapterIndex + 1];
      navigate(`/view/${prevChapter.slug}`);
    }
  };

  const isLoggedIn = isAuthenticated || !!apiClient.getAuthToken();

  const handleNextChapter = () => {
    if (currentChapterIndex > 0) {
      const nextChapter = allChapters[currentChapterIndex - 1];
      if (isChapterAccessLocked(allChapters, nextChapter.slug, isLoggedIn)) {
        setPendingChapterSlug(nextChapter.slug);
        setLoginOpen(true);
        return;
      }
      navigate(`/view/${nextChapter.slug}`);
    }
  };

  const handleChapterSelect = (chapter) => {
    if (requiresChapterLogin(chapter, isLoggedIn)) {
      setPendingChapterSlug(chapter.slug);
      setShowChapterList(false);
      setLoginOpen(true);
      return;
    }
    setPendingChapterSlug(null);
    navigate(`/view/${chapter.slug}`);
    setShowChapterList(false);
  };

  const hasPrevChapter = currentChapterIndex < allChapters.length - 1;
  const hasNextChapter = currentChapterIndex > 0;

  // Track scroll for hiding UI controls
  const lastScrollYRef = useRef(0);
  useEffect(() => {
    let rafScheduled = false;
    const handleScroll = () => {
      if (rafScheduled) return;
      rafScheduled = true;
      requestAnimationFrame(() => {
        rafScheduled = false;
        const currentScrollY = window.pageYOffset || document.documentElement.scrollTop;
        // If user scrolls up or down, hide controls if they were visible
        if (Math.abs(currentScrollY - lastScrollYRef.current) > 5) {
          setIsControlsVisible(false);
        }
        lastScrollYRef.current = currentScrollY;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Handle tap/click on background/image to toggle controls visibility
  const handleMainAreaClick = (e) => {
    // Prevent toggle if clicking interactive elements, buttons, modals, or drawer
    if (
      e.target.closest('button') ||
      e.target.closest('a') ||
      e.target.closest('input') ||
      e.target.closest('[role="dialog"]') ||
      showChapterList ||
      showSettingsDrawer ||
      chapterSharePopupOpen
    ) {
      return;
    }
    setIsControlsVisible((prev) => !prev);
  };

  // Premium Alert Trigger
  const triggerPremiumAlert = (featureName) => {
    toast.info(
      <div className="flex flex-col gap-1 text-left">
        <div className="flex items-center gap-1.5 font-bold text-amber-400">
          <Crown className="h-4 w-4" /> Fitur Premium VIP!
        </div>
        <p className="text-xs text-gray-200">
          {featureName} hanya tersedia untuk member VIP. Yuk upgrade akun kamu!
        </p>
      </div>,
      { autoClose: 4000 }
    );
  };

  // Handle Settings Toggle Button
  const handleOpenSettings = () => {
    if (!isPremiumUser) {
      triggerPremiumAlert('Reader Settings');
      return;
    }
    setShowSettingsDrawer(true);
  };

  // Handle Auto Scroll Toggle Button
  const handleToggleAutoScroll = () => {
    if (!isPremiumUser) {
      triggerPremiumAlert('Auto Scroll');
      return;
    }
    setAutoScrollEnabled((prev) => !prev);
  };

  // Handle Download PDF
  const handleDownloadPdf = async () => {
    if (!chapterSlug) return;
    try {
      setDownloadingPdf(true);
      toast.info('Menyiapkan download chapter PDF...');
      await downloadChapterPdf({
        slug: chapterSlug,
        mangaTitle: mangaData?.title || 'KomikNesia',
        chapterNumber: currentChapter?.number || chapterData?.number || '0',
      });
      toast.success('Chapter berhasil diunduh sebagai PDF!');
    } catch (err) {
      console.error(err);
      toast.error(err.message || 'Gagal mengunduh chapter PDF');
    } finally {
      setDownloadingPdf(false);
    }
  };

  // Scroll functions
  const scrollUp = () => {
    if (autoScrollEnabled) setAutoScrollEnabled(false);
    const scrollAmount = 600;
    const currentPosition = window.pageYOffset || document.documentElement.scrollTop;
    window.scrollTo({ 
      top: Math.max(0, currentPosition - scrollAmount), 
      behavior: 'smooth' 
    });
  };

  const scrollDown = () => {
    if (autoScrollEnabled) setAutoScrollEnabled(false);
    const scrollAmount = 600;
    const currentPosition = window.pageYOffset || document.documentElement.scrollTop;
    window.scrollTo({ 
      top: currentPosition + scrollAmount, 
      behavior: 'smooth' 
    });
  };

  const scrollToComments = () => {
    if (commentSectionRef.current) {
      commentSectionRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Auto Scroll Engine
  useEffect(() => {
    if (!isPremiumUser || !autoScrollEnabled) {
      if (autoScrollTimerRef.current != null) {
        cancelAnimationFrame(autoScrollTimerRef.current);
        autoScrollTimerRef.current = null;
      }
      return;
    }

    autoScrollAccumRef.current = 0;
    const speedIdx = Math.min(
      AUTO_SCROLL_PX_PER_SEC.length - 1,
      Math.max(0, Number(autoScrollSpeed) || 0)
    );
    const pxPerSec = AUTO_SCROLL_PX_PER_SEC[speedIdx];

    let lastTs = null;
    const tick = (now) => {
      if (lastTs == null) lastTs = now;
      const dt = Math.min(100, now - lastTs);
      lastTs = now;
      autoScrollAccumRef.current += (pxPerSec * dt) / 1000;
      const step = Math.floor(autoScrollAccumRef.current);
      if (step > 0) {
        window.scrollBy({ top: step, left: 0, behavior: 'auto' });
        autoScrollAccumRef.current -= step;
      }
      autoScrollTimerRef.current = requestAnimationFrame(tick);
    };
    autoScrollTimerRef.current = requestAnimationFrame(tick);

    return () => {
      if (autoScrollTimerRef.current != null) {
        cancelAnimationFrame(autoScrollTimerRef.current);
        autoScrollTimerRef.current = null;
      }
      autoScrollAccumRef.current = 0;
    };
  }, [isPremiumUser, autoScrollEnabled, autoScrollSpeed]);

  // Turn off auto-scroll when user manually scrolls/interacts
  useEffect(() => {
    if (!isPremiumUser || !autoScrollEnabled) return;

    const disableAutoScrollByUser = () => {
      setAutoScrollEnabled(false);
    };

    const onKeyDown = (event) => {
      const scrollKeys = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Spacebar'];
      if (scrollKeys.includes(event.key)) {
        disableAutoScrollByUser();
      }
    };

    window.addEventListener('wheel', disableAutoScrollByUser, { passive: true });
    window.addEventListener('touchmove', disableAutoScrollByUser, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('wheel', disableAutoScrollByUser);
      window.removeEventListener('touchmove', disableAutoScrollByUser);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isPremiumUser, autoScrollEnabled]);

  const chapterLocked =
    !authLoading && isChapterAccessLocked(allChapters, chapterSlug, isLoggedIn);

  useEffect(() => {
    if (chapterLocked && !loginOpen) {
      setLoginOpen(true);
    }
  }, [chapterLocked, loginOpen]);

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="nb-card p-8 text-center">
          <Loader2 className="h-10 w-10 animate-spin text-[#6D4AFF] mx-auto mb-3" />
          <p className="text-gray-700 font-bold text-sm">Memuat chapter...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen nb-dot-bg flex items-center justify-center p-4">
        <div className="nb-card p-8 text-center max-w-md">
          <p className="text-red-600 font-bold mb-4">{error}</p>
          <button
            onClick={() => navigate(mangaSlug ? `/komik/${mangaSlug}` : '/')}
            className="nb-btn-primary px-6 py-2.5 text-sm"
          >
            {mangaSlug ? 'Kembali ke Detail Manga' : 'Kembali ke Beranda'}
          </button>
        </div>
      </div>
    );
  }

  if (!chapterData) {
    return (
      <div className="min-h-screen nb-dot-bg flex items-center justify-center p-4">
        <div className="nb-card p-8 text-center">
          <p className="text-gray-700 font-bold">Chapter tidak ditemukan</p>
        </div>
      </div>
    );
  }

  const currentChapter =
    findChapterInList(allChapters, chapterSlug) ||
    (currentChapterIndex >= 0 ? allChapters[currentChapterIndex] : null);
  const chapterNumber = currentChapter?.number || chapterData?.number;
  const mangaTitle = mangaData?.title || chapterData?.title || 'KingKomik';
  const pageTitle = `${mangaTitle} Chapter ${chapterNumber} Bahasa Indonesia | KingKomik`;
  const pageDescription = `Baca ${mangaTitle} chapter ${chapterNumber} bahasa Indonesia terbaru di KingKomik. Episode terbaru, Update cepat, kualitas gambar jernih, dan mudah dibaca.`;
  const chapterShareTitle = `${mangaTitle} Chapter ${chapterNumber}`;

  return (
    <div
      ref={topRef}
      onClick={handleMainAreaClick}
      className="min-h-screen nb-dot-bg text-gray-900 relative select-none"
    >
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <link rel="canonical" href={chapterShareUrl} />
      </Helmet>

      {/* Floating Top Header Pill */}
      <header
        className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 w-[92%] max-w-xl ${
          isControlsVisible
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-6 pointer-events-none'
        }`}
      >
        <div className="bg-white border-2 border-gray-900 rounded-2xl px-4 py-2.5 shadow-nb flex items-center justify-between text-gray-900">
          <button
            onClick={() => navigate(mangaSlug ? `/komik/${mangaSlug}` : '/')}
            className="p-1.5 rounded-xl border-2 border-gray-900 bg-[#FBF8F1] hover:bg-[#CAFF33] transition-colors text-gray-900"
            title="Kembali ke detail manga"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="text-center mx-3 min-w-0 flex-1">
            <h1 className="font-display text-xs sm:text-sm font-extrabold truncate tracking-wide text-gray-900 uppercase">
              {mangaData?.title || 'Loading...'}
            </h1>
            <p className="text-[11px] font-extrabold text-[#6D4AFF] uppercase tracking-wider">
              CHAPTER {currentChapter?.number || chapterData?.number}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setChapterSharePopupOpen(true)}
              className="p-1.5 rounded-xl border-2 border-gray-900 bg-[#FBF8F1] hover:bg-[#CAFF33] transition-colors text-gray-900"
              title="Bagikan chapter"
            >
              <Share2 className="h-4.5 w-4.5" />
            </button>
            <button
              onClick={() => navigate('/')}
              className="p-1.5 rounded-xl border-2 border-gray-900 bg-[#FBF8F1] hover:bg-[#CAFF33] transition-colors text-gray-900"
              title="Ke beranda"
            >
              <Home className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Chapter List Modal */}
      {showChapterList && (
        <div className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm">
          <div className="nb-card max-w-2xl w-full max-h-[85vh] sm:max-h-[80vh] overflow-hidden flex flex-col">
            <div className="flex justify-between items-center p-4 border-b-2 border-gray-900 bg-[#CAFF33]">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-gray-900 uppercase">Daftar Chapter</h2>
              <button
                onClick={() => setShowChapterList(false)}
                className="p-1.5 rounded-xl border-2 border-gray-900 bg-white text-gray-900 hover:bg-gray-100 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 p-3 sm:p-4 space-y-2 bg-[#FBF8F1]">
              {allChapters.map((chapter, index) => (
                <button
                  key={chapter.id}
                  onClick={() => handleChapterSelect(chapter)}
                  className={`w-full text-left p-3.5 rounded-xl border-2 border-gray-900 transition-all shadow-nb-sm ${
                    chapter.slug === chapterSlug
                      ? 'bg-[#6D4AFF] text-white font-bold'
                      : 'bg-white hover:bg-[#CAFF33] text-gray-900 font-semibold'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Chapter {chapter.number}</span>
                    {index === 0 && (
                      <span className="nb-badge bg-[#FFD43B] text-gray-900">
                        NEW
                      </span>
                    )}
                  </div>
                  {chapter.title && chapter.title !== `Chapter ${chapter.number}` && (
                    <p className={`text-xs mt-1 truncate ${chapter.slug === chapterSlug ? 'text-white/80' : 'text-gray-500'}`}>{chapter.title}</p>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="min-h-screen py-0 px-0">
        <div
          className="mx-auto transition-all duration-200"
          style={{
            maxWidth: fitToWidth ? '100%' : `${readerImageWidth}px`,
          }}
        >
          {/* Ad Banner - Top (Sebelum Chapter Images) */}
          {!isPremiumUser && mangaDetailTopAds.length > 0 && (
            <div className="px-4 my-4">
              <AdBanner ads={mangaDetailTopAds} layout="grid" columns={1} />
            </div>
          )}

          {chapterLocked ? (
            <div className="px-4 py-24 text-center">
              <div className="nb-card p-8 max-w-md mx-auto">
                <p className="mb-2 font-display text-lg font-extrabold text-gray-900">Chapter Terkunci</p>
                <p className="mb-6 text-sm font-medium text-gray-600">
                  Chapter ini baru rilis kurang dari 2 jam. Login untuk membaca sekarang, atau tunggu hingga 2 jam setelah rilis untuk baca tanpa login.
                </p>
                <button
                  type="button"
                  onClick={() => setLoginOpen(true)}
                  className="nb-btn-primary px-6 py-3 text-sm"
                >
                  Login untuk Melanjutkan
                </button>
              </div>
            </div>
          ) : (
            <div className="webtoon-pages flex flex-col gap-0 p-0 m-0 select-none">
              {chapterData?.images && chapterData.images.length > 0 ? (
                <>
                  {chapterData.images.map((image, index) => {
                    const { src } = normalizeChapterImage(image);
                    return (
                      <div
                        key={index}
                        className="w-full m-0 p-0 leading-[0] overflow-hidden"
                      >
                        <LazyImage
                          src={getImageUrl(src)}
                          alt={`Page ${index + 1}`}
                          className="w-full h-auto block align-bottom m-0 p-0 border-0 outline-none"
                          wrapperClassName="w-full block m-0 p-0 leading-[0] min-h-0"
                          loadingClassName="min-h-[40vh] sm:min-h-[50vh]"
                        />
                      </div>
                    );
                  })}
                  {/* Credit Banner */}
                  <div className="w-full m-0 p-0 leading-[0] overflow-hidden">
                    <img
                      src={creditBanner}
                      alt="KomikNesia Credit Banner"
                      className="w-full h-auto block align-bottom m-0 p-0 border-0 outline-none"
                      loading="lazy"
                    />
                  </div>
                </>
              ) : (
                <div className="text-center py-20 text-gray-400 text-sm">
                  Tidak ada gambar tersedia untuk chapter ini
                </div>
              )}
            </div>
          )}

          {/* Bagikan chapter & Lapor error (Discord & Donasi hidden for now) */}
          <div className="px-4 pt-8 pb-4">
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setChapterSharePopupOpen(true)}
                className="nb-btn-white w-full py-3 px-3 text-xs sm:text-sm"
              >
                <Share2 className="h-5 w-5 text-[#6D4AFF] shrink-0" />
                <span>Bagikan chapter</span>
              </button>

              {false && (
              <>
              <a
                href={discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="nb-btn-white w-full py-3 px-3 text-xs sm:text-sm"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-gray-900 bg-[#5865F2]">
                  <img src={discordIcon} alt="" className="h-4 w-4" aria-hidden />
                </div>
                <span>Discord</span>
              </a>

              <a
                href={donateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="nb-btn-amber w-full py-2.5 px-3 text-xs sm:text-sm"
              >
                <Heart className="h-5 w-5 text-gray-900 shrink-0" />
                <span>Donasi</span>
              </a>
              </>
              )}

              <button
                type="button"
                onClick={() => {
                  const q = new URLSearchParams({
                    topic: 'lapor-error-komik',
                    chapter: chapterSlug || '',
                  });
                  if (mangaSlug) q.set('manga', mangaSlug);
                  const title = mangaData?.title || chapterData?.title;
                  if (title) q.set('judul', title);
                  navigate(`/contact?${q.toString()}`);
                }}
                className="nb-btn-white w-full py-3 px-3 text-xs sm:text-sm"
              >
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
                <span>Lapor error</span>
              </button>
            </div>
          </div>

          {/* Reaksi chapter */}
          <div className="px-4 py-4">
            <div className="nb-card p-6">
              <div className="mb-4 text-center">
                <h3 className="font-display text-lg font-extrabold text-gray-900">Reaksi chapter ini</h3>
                <p className="mt-1 text-xs font-semibold text-gray-500">
                  {sumReactionCounts(chapterReactionData).toLocaleString('id-ID')} reaksi
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                {REACTION_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleChapterReaction(opt.id)}
                    disabled={chapterReactionLoading}
                    className={`flex min-w-[4.5rem] flex-col items-center rounded-xl border-2 border-gray-900 px-3 py-2.5 shadow-nb-sm transition-all ${
                      selectedChapterReaction === opt.id
                        ? 'bg-[#CAFF33] -translate-x-[1px] -translate-y-[1px] shadow-nb'
                        : 'bg-[#FBF8F1] hover:bg-white'
                    } ${chapterReactionLoading ? 'cursor-not-allowed opacity-50' : ''}`}
                  >
                    <img
                      src={opt.image}
                      alt={opt.label}
                      className="h-10 w-10 object-contain"
                    />
                    <span className="mt-1 text-[11px] font-bold text-gray-900">
                      {opt.label}
                    </span>
                    <span className="mt-0.5 text-xs font-extrabold text-[#6D4AFF]">
                      {chapterReactionData[opt.id] ?? 0}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Prev & Next Ch Navigation */}
          <div className="px-4 py-3">
            <div className="flex items-center gap-3 mb-3">
              <button
                type="button"
                onClick={handlePrevChapter}
                disabled={!hasPrevChapter}
                className={`flex-1 flex items-center justify-center gap-2 rounded-2xl border-2 border-gray-900 py-3.5 px-4 font-bold text-sm sm:text-base transition-all ${
                  hasPrevChapter
                    ? 'bg-[#6D4AFF] hover:bg-[#5B3DF5] text-white cursor-pointer shadow-nb'
                    : 'bg-gray-200 text-gray-500 opacity-60 cursor-not-allowed'
                }`}
              >
                <ChevronLeft className="h-5 w-5" />
                <span>Prev Ch</span>
              </button>

              <button
                type="button"
                onClick={handleNextChapter}
                disabled={!hasNextChapter}
                className={`flex-1 flex items-center justify-center gap-2 rounded-2xl border-2 border-gray-900 py-3.5 px-4 font-bold text-sm sm:text-base transition-all ${
                  hasNextChapter
                    ? 'bg-[#CAFF33] hover:bg-[#bce830] text-gray-900 cursor-pointer shadow-nb'
                    : 'bg-gray-200 text-gray-500 opacity-60 cursor-not-allowed'
                }`}
              >
                <span>Next Ch</span>
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowChapterList(true)}
              className="nb-btn-white w-full justify-between py-3.5 px-5 text-sm sm:text-base"
            >
              <span>Chapter {chapterNumber}</span>
              <List className="h-5 w-5 text-gray-900" />
            </button>
          </div>

          {/* Ad Banner - Bottom */}
          {!isPremiumUser && mangaDetailBottomAds.length > 0 && (
            <div className="px-4 my-6">
              <AdBanner ads={mangaDetailBottomAds} layout="grid" columns={2} />
            </div>
          )}

          {/* Comment Section Ref Target */}
          <div ref={commentSectionRef} className="px-4 py-6">
            <CommentSection
              mangaId={mangaSlug || mangaData?.slug || mangaData?.id}
              chapterId={currentChapter?.id}
              externalSlug={chapterSlug}
            />
          </div>
        </div>
      </main>

      {/* Floating Bottom Navigation Toolbar */}
      <div
        className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 max-w-[95vw] ${
          isControlsVisible
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-6 pointer-events-none'
        }`}
      >
        <div className="bg-white border-2 border-gray-900 rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 shadow-nb flex items-center justify-center gap-1.5 xs:gap-2.5 sm:gap-4 text-gray-900 max-w-full overflow-x-auto no-scrollbar">
          {/* Prev Chapter */}
          <button
            onClick={handlePrevChapter}
            disabled={!hasPrevChapter}
            className={`p-1.5 sm:p-2 rounded-xl transition-colors ${
              hasPrevChapter
                ? 'hover:bg-[#CAFF33] text-gray-900'
                : 'text-gray-400 cursor-not-allowed'
            }`}
            title="Prev Chapter"
          >
            <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>

          {/* Settings Button */}
          <button
            onClick={handleOpenSettings}
            className="p-1.5 sm:p-2 rounded-xl hover:bg-[#CAFF33] text-gray-900 transition-colors relative"
            title="Reader Settings"
          >
            <Settings className="h-4 w-4 sm:h-5 sm:w-5" />
            {!isPremiumUser && (
              <Crown className="h-3 w-3 text-[#6D4AFF] absolute -top-0.5 -right-0.5" />
            )}
          </button>

          {/* Auto Scroll Play/Pause Button */}
          <button
            onClick={handleToggleAutoScroll}
            className={`p-2 sm:p-2.5 rounded-xl border-2 border-gray-900 transition-all shadow-nb-sm ${
              autoScrollEnabled
                ? 'bg-[#CAFF33] text-gray-900'
                : 'bg-[#6D4AFF] hover:bg-[#5B3DF5] text-white'
            }`}
            title={autoScrollEnabled ? 'Pause Auto Scroll' : 'Play Auto Scroll'}
          >
            {autoScrollEnabled ? (
              <Pause className="h-4 w-4 sm:h-5 sm:w-5 fill-current" />
            ) : (
              <Play className="h-4 w-4 sm:h-5 sm:w-5 fill-current ml-0.5" />
            )}
          </button>

          {/* Chapter List Modal Trigger */}
          <button
            onClick={() => setShowChapterList(true)}
            className="p-1.5 sm:p-2 rounded-xl hover:bg-[#CAFF33] text-gray-900 transition-colors"
            title="Daftar Chapter"
          >
            <List className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>

          {/* Download Chapter PDF */}
          <button
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="p-1.5 sm:p-2 rounded-xl hover:bg-[#FFD43B] transition-colors text-amber-600"
            title="Unduh Chapter (PDF)"
          >
            <Download className={`h-4 w-4 sm:h-5 sm:w-5 ${downloadingPdf ? 'animate-bounce' : ''}`} />
          </button>

          {/* Scroll to Comments */}
          <button
            onClick={scrollToComments}
            className="p-1.5 sm:p-2 rounded-xl hover:bg-[#CAFF33] text-gray-900 transition-colors"
            title="Ke Komentar"
          >
            <MessageSquare className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>

          {/* Next Chapter */}
          <button
            onClick={handleNextChapter}
            disabled={!hasNextChapter}
            className={`p-1.5 sm:p-2 rounded-xl transition-colors ${
              hasNextChapter
                ? 'hover:bg-[#CAFF33] text-gray-900'
                : 'text-gray-400 cursor-not-allowed'
            }`}
            title="Next Chapter"
          >
            <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </div>
      </div>

      {/* Right Side Navigation Buttons */}
      <div
        className={`fixed right-4 bottom-24 z-40 flex flex-col gap-2 transition-all duration-300 ${
          isControlsVisible
            ? 'opacity-100 translate-x-0 pointer-events-auto'
            : 'opacity-0 translate-x-6 pointer-events-none'
        }`}
      >
        <button
          onClick={scrollUp}
          className="nb-btn-white p-3 rounded-2xl hover:bg-[#CAFF33]"
          title="Scroll Ke Atas"
        >
          <ChevronUp className="h-5 w-5" />
        </button>
        <button
          onClick={scrollDown}
          className="nb-btn-white p-3 rounded-2xl hover:bg-[#CAFF33]"
          title="Scroll Ke Bawah"
        >
          <ChevronDown className="h-5 w-5" />
        </button>
      </div>

      {/* Reader Settings Drawer / Sidebar */}
      {showSettingsDrawer && (
        <div className="fixed inset-0 z-[80] flex justify-end bg-black/50 backdrop-blur-sm transition-opacity duration-300">
          <div className="bg-white border-l-2 border-gray-900 w-full max-w-md h-full p-6 flex flex-col overflow-y-auto shadow-nb-lg text-gray-900">
            {/* Header Drawer */}
            <div className="flex justify-between items-center pb-4 border-b-2 border-gray-900">
              <h2 className="font-display text-xl font-extrabold tracking-tight uppercase">Reader Settings</h2>
              <button
                onClick={() => setShowSettingsDrawer(false)}
                className="nb-btn-white p-1.5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Settings Options */}
            <div className="py-6 space-y-6 flex-1">
              {/* Fit To Width Toggle */}
              <div className="bg-[#FBF8F1] border-2 border-gray-900 rounded-2xl p-4 flex items-center justify-between">
                <span className="font-extrabold text-sm tracking-wider uppercase">FIT TO WIDTH</span>
                <button
                  type="button"
                  onClick={() => setFitToWidth((prev) => !prev)}
                  className={`nb-btn px-3.5 py-1 text-xs ${
                    fitToWidth
                      ? 'bg-[#CAFF33] text-gray-900'
                      : 'bg-white text-gray-700'
                  }`}
                >
                  {fitToWidth ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Image Width Slider */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-extrabold tracking-wider text-gray-700">
                  <span>IMAGE WIDTH: {fitToWidth ? 'FIT (100%)' : `${readerImageWidth}PX`}</span>
                </div>
                <input
                  type="range"
                  min={500}
                  max={1200}
                  step={50}
                  disabled={fitToWidth}
                  value={readerImageWidth}
                  onChange={(e) => setReaderImageWidth(Number(e.target.value))}
                  className="w-full accent-red-600 bg-white/10 rounded-lg h-2 cursor-pointer disabled:opacity-40"
                />
              </div>

              {/* Auto-Scroll Speed Slider */}
              <div className="space-y-2 pt-2">
                <div className="flex justify-between text-xs font-semibold tracking-wider text-gray-300">
                  <span>AUTO-SCROLL SPEED: {autoScrollSpeed + 1}X</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={1}
                  value={autoScrollSpeed}
                  onChange={(e) => setAutoScrollSpeed(Number(e.target.value))}
                  className="w-full accent-red-600 bg-white/10 rounded-lg h-2 cursor-pointer"
                />
                <p className="text-[11px] text-gray-500 italic">Adjust the speed of automatic scrolling</p>
              </div>

              <hr className="border-white/10 my-4" />

              {/* Keyboard Shortcuts Reference */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  KEYBOARD SHORTCUTS
                </h3>
                <div className="space-y-2 text-xs text-gray-300">
                  <div className="flex justify-between">
                    <span className="font-mono text-gray-400">↑ / ↓</span>
                    <span>Scroll</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-mono text-gray-400">← / →</span>
                    <span>Chapters</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-mono text-gray-400">Control + Space</span>
                    <span>Toggle auto-scroll</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-mono text-gray-400">Esc</span>
                    <span>Close panels</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Close Button */}
            <div className="pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowSettingsDrawer(false)}
                className="w-full py-3 bg-white/10 hover:bg-white/20 text-white font-bold text-xs tracking-widest uppercase rounded-xl transition-all"
              >
                CLOSE
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Popup Bagikan Chapter */}
      {chapterSharePopupOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Bagikan Chapter Ini"
        >
          <div className="nb-card max-h-[90vh] w-full max-w-md overflow-y-auto p-5 text-left">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-gray-900">Bagikan Chapter Ini</h3>
              <button
                type="button"
                onClick={() => setChapterSharePopupOpen(false)}
                className="rounded-lg border-2 border-gray-900 bg-[#FBF8F1] p-1.5 text-gray-900 transition-colors hover:bg-[#CAFF33]"
                aria-label="Tutup"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mb-4 text-sm font-medium text-gray-600">
              Pilih cara membagikan tautan chapter komik ini ke teman atau medsos kamu.
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  copyChapterShareLink('default');
                }}
                className="flex w-full items-center gap-3 rounded-xl border-2 border-gray-900 bg-[#FBF8F1] px-3 py-3 text-left text-sm font-bold text-gray-900 shadow-nb-sm transition-colors hover:bg-[#CAFF33]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-gray-900 bg-[#6D4AFF] text-white">
                  <Copy className="h-5 w-5" aria-hidden />
                </span>
                <span>Salin tautan</span>
              </button>

              <WhatsappShareButton
                url={chapterShareUrl}
                title={chapterShareTitle}
                separator=" — "
                className="flex w-full items-center gap-3 rounded-xl border-2 border-gray-900 bg-[#FBF8F1] px-3 py-3 text-left text-sm font-bold text-gray-900 shadow-nb-sm transition-colors hover:bg-[#CAFF33]"
                resetButtonStyle={false}
                onClick={() => setChapterSharePopupOpen(false)}
              >
                <WhatsappIcon size={40} round />
                <span>WhatsApp</span>
              </WhatsappShareButton>

              <TwitterShareButton
                url={chapterShareUrl}
                title={chapterShareTitle}
                className="flex w-full items-center gap-3 rounded-xl border-2 border-gray-900 bg-[#FBF8F1] px-3 py-3 text-left text-sm font-bold text-gray-900 shadow-nb-sm transition-colors hover:bg-[#CAFF33]"
                resetButtonStyle={false}
                onClick={() => setChapterSharePopupOpen(false)}
              >
                <TwitterIcon size={40} round />
                <span>X (Twitter)</span>
              </TwitterShareButton>

              <button
                type="button"
                onClick={() => copyChapterShareLink('tiktok')}
                className="flex w-full items-center gap-3 rounded-xl border-2 border-gray-900 bg-[#FBF8F1] px-3 py-3 text-left text-sm font-bold text-gray-900 shadow-nb-sm transition-colors hover:bg-[#CAFF33]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-gray-900 bg-gray-900 text-lg font-bold tracking-tight text-white" aria-hidden>
                  TT
                </span>
                <span>TikTok</span>
              </button>

              <TelegramShareButton
                url={chapterShareUrl}
                title={chapterShareTitle}
                className="flex w-full items-center gap-3 rounded-xl border-2 border-gray-900 bg-[#FBF8F1] px-3 py-3 text-left text-sm font-bold text-gray-900 shadow-nb-sm transition-colors hover:bg-[#CAFF33]"
                resetButtonStyle={false}
                onClick={() => setChapterSharePopupOpen(false)}
              >
                <TelegramIcon size={40} round />
                <span>Telegram</span>
              </TelegramShareButton>
            </div>
          </div>
        </div>
      )}

      {/* Login Modal */}
      <LoginModal
        open={loginOpen}
        onClose={() => {
          setLoginOpen(false);
          setPendingChapterSlug(null);
        }}
        onSuccess={async () => {
          setLoginOpen(false);
          if (pendingChapterSlug) {
            const targetSlug = pendingChapterSlug;
            setPendingChapterSlug(null);
            navigate(`/view/${targetSlug}`);
            return;
          }
          await fetchChapterData();
        }}
      />
    </div>
  );
};

export default ChapterReader;










