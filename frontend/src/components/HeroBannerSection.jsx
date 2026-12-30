import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Star, ChevronLeft, ChevronRight, BookOpen } from "lucide-react";
import LazyImage from "./LazyImage";
import { getImageUrl } from "../utils/api";

const HeroBannerSection = ({ banners = [] }) => {
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const autoPlayRef = useRef(null);

  const activeBanners = banners.filter((b) => b.is_active !== false);

  const handleNext = useCallback(() => {
    if (activeBanners.length <= 1) return;
    setIsTransitioning(true);
    setCurrentIndex((prev) => (prev + 1) % activeBanners.length);
    setTimeout(() => setIsTransitioning(false), 300);
  }, [activeBanners.length]);

  const handlePrev = useCallback(() => {
    if (activeBanners.length <= 1) return;
    setIsTransitioning(true);
    setCurrentIndex((prev) => (prev - 1 + activeBanners.length) % activeBanners.length);
    setTimeout(() => setIsTransitioning(false), 300);
  }, [activeBanners.length]);

  useEffect(() => {
    if (activeBanners.length <= 1) return;
    autoPlayRef.current = setInterval(() => {
      handleNext();
    }, 5000);
    return () => {
      if (autoPlayRef.current) clearInterval(autoPlayRef.current);
    };
  }, [activeBanners.length, handleNext]);

  if (!activeBanners || activeBanners.length === 0) {
    return (
      <div className="relative overflow-hidden rounded-2xl border-2 border-gray-900 bg-[#6D4AFF] shadow-nb p-6 sm:p-10 flex flex-col justify-between min-h-[260px] sm:min-h-[340px]">
        <div className="absolute -right-10 -bottom-10 w-56 h-56 rounded-full bg-[#CAFF33] border-2 border-gray-900 opacity-90 pointer-events-none" />
        <div className="absolute right-12 top-6 w-16 h-16 rounded-2xl rotate-12 bg-[#FFD43B] border-2 border-gray-900 shadow-nb-sm pointer-events-none hidden sm:block" />
        <div className="relative z-10 max-w-xl">
          <span className="nb-badge bg-[#CAFF33] text-gray-900 shadow-nb-sm mb-4">
            KINGKOMIK • BACA GRATIS
          </span>
          <h2 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight drop-shadow-[3px_3px_0px_#111827] mb-3">
            Jelajahi Ribuan Manga, Manhwa & Manhua Favoritmu!
          </h2>
          <p className="text-sm sm:text-base text-white/90 font-medium mb-6 max-w-md">
            Nikmati pengalaman membaca komik yang cepat, bersih, dan update setiap hari tanpa ribet.
          </p>
        </div>
        <div className="relative z-10 flex flex-wrap gap-3">
          <Link to="/content" className="nb-btn-lime px-5 py-2.5 text-sm">
            <BookOpen className="h-4 w-4" />
            Mulai Baca Sekarang
          </Link>
          <Link to="/jadwal" className="nb-btn-white px-5 py-2.5 text-sm">
            Lihat Jadwal Rilis
          </Link>
        </div>
      </div>
    );
  }

  const currentItem = activeBanners[currentIndex] || activeBanners[0];
  const coverUrl = getImageUrl(currentItem.image || currentItem.cover);
  const targetPath = currentItem.href || currentItem.link || (currentItem.slug ? `/komik/${currentItem.slug}` : null);

  return (
    <div className="relative">
      <div className="relative overflow-hidden rounded-2xl border-2 border-gray-900 bg-[#FBF8F1] shadow-nb">
        {/* Banner Slide Container */}
        <div className="relative min-h-[260px] sm:min-h-[340px] w-full p-5 sm:p-8 flex flex-col justify-between overflow-hidden">
          {/* Bright Cover Background (not overly dark) */}
          <div
            className={`absolute inset-0 transition-opacity duration-500 ease-in-out ${
              isTransitioning ? "opacity-75" : "opacity-100"
            }`}
          >
            <LazyImage
              src={coverUrl}
              alt={currentItem.title}
              className="h-full w-full object-cover object-center scale-105 blur-[3px] brightness-95"
              wrapperClassName="h-full w-full"
            />
          </div>

          <div className="absolute inset-0 bg-gradient-to-t from-gray-900/75 via-gray-900/25 to-gray-900/10 pointer-events-none" />

          {/* Top Badges */}
          <div className="relative z-10 flex items-center gap-2 mb-4">
            {currentItem.series && (
              <span className="nb-badge bg-[#CAFF33] text-gray-900 shadow-nb-sm">
                {currentItem.series}
              </span>
            )}
            {currentItem.rating > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-white border-2 border-gray-900 px-2.5 py-0.5 text-[10px] sm:text-xs font-extrabold text-gray-900 shadow-nb-sm">
                <Star className="h-3 w-3 fill-[#FFD43B] text-gray-900" />
                <span>{Number(currentItem.rating).toFixed(1)}</span>
              </span>
            )}
          </div>

          {/* Content Details + Framed Manga Cover Poster on Right */}
          <div
            className={`relative z-10 flex items-end justify-between gap-5 transition-opacity duration-300 ${
              isTransitioning ? "opacity-75" : "opacity-100"
            }`}
          >
            <div className="flex flex-col gap-3 min-w-0 flex-1 pb-2">
              <h2 className="font-display text-xl sm:text-3xl md:text-4xl font-bold text-white leading-tight drop-shadow-[3px_3px_0px_#111827] line-clamp-2 max-w-xl">
                {currentItem.title}
              </h2>

              {targetPath && (
                <div className="flex items-center gap-2 pt-1">
                  {targetPath.startsWith("http") ? (
                    <a
                      href={targetPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="nb-btn-lime px-5 py-2.5 text-xs sm:text-sm"
                    >
                      <BookOpen className="h-4 w-4" />
                      <span>BACA SEKARANG</span>
                    </a>
                  ) : (
                    <Link
                      to={targetPath}
                      className="nb-btn-lime px-5 py-2.5 text-xs sm:text-sm"
                    >
                      <BookOpen className="h-4 w-4" />
                      <span>BACA SEKARANG</span>
                    </Link>
                  )}
                </div>
              )}
            </div>

            {/* Crisp Manga Cover Poster */}
            <div className="w-28 sm:w-40 md:w-44 aspect-[3/4] shrink-0 overflow-hidden rounded-2xl border-2 border-gray-900 shadow-nb-lg bg-white rotate-2 hover:rotate-0 transition-transform duration-200">
              <LazyImage
                src={coverUrl}
                alt={currentItem.title}
                className="h-full w-full object-cover"
                wrapperClassName="h-full w-full"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Floating Bottom Center Pill Controls (matching reference image 2) */}
      {activeBanners.length > 1 && (
        <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-2 rounded-full border-2 border-gray-900 bg-white px-3 py-1.5 shadow-nb-sm">
          <button
            type="button"
            onClick={handlePrev}
            className="p-0.5 text-gray-900 hover:text-[#6D4AFF] transition-colors"
            aria-label="Banner sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
          </button>
          <div className="flex items-center gap-1.5">
            {activeBanners.map((b, idx) => (
              <button
                key={b.id || idx}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={`h-2 rounded-full transition-all border border-gray-900 ${
                  idx === currentIndex
                    ? "w-5 bg-[#6D4AFF]"
                    : "w-2 bg-gray-200 hover:bg-gray-300"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="p-0.5 text-gray-900 hover:text-[#6D4AFF] transition-colors"
            aria-label="Banner berikutnya"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </div>
      )}
    </div>
  );
};

export default HeroBannerSection;
