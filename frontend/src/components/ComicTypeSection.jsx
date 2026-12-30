import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, Sparkles, Flame, ChevronRight, LayoutGrid, List } from "lucide-react";
import MangaCard from "./MangaCard";
import { useIsMdUp } from "../hooks/useIsMdUp";
import { apiClient } from "../utils/api";

const sectionIcons = {
  manhwa: Sparkles,
  manga: BookOpen,
  manhua: Flame,
};

const sectionBadges = {
  manhwa: { num: "03 / Korea", bg: "bg-[#FFD43B]" },
  manga: { num: "04 / Jepang", bg: "bg-[#CAFF33]" },
  manhua: { num: "05 / Tiongkok", bg: "bg-[#6D4AFF] text-white" },
};

const ComicTypeSection = ({ title, type, targetUrl }) => {
  const navigate = useNavigate();
  const isMdUp = useIsMdUp();
  const [mangaList, setMangaList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cardLayout, setCardLayout] = useState("vertical");

  const visibleManga = isMdUp ? mangaList.slice(0, 10) : mangaList.slice(0, 6);

  const fetchTypeManga = useCallback(async () => {
    try {
      setLoading(true);
      const response = await apiClient.getContents({
        page: 1,
        per_page: 10,
        type: type.toLowerCase(),
        orderBy: "Update",
      });

      if (response.status && response.data) {
        setMangaList(response.data);
      } else {
        setMangaList([]);
      }
    } catch (error) {
      console.error(`Error fetching ${type} manga:`, error);
      setMangaList([]);
    } finally {
      setLoading(false);
    }
  }, [type]);

  useEffect(() => {
    fetchTypeManga();
  }, [fetchTypeManga]);

  const IconComponent = sectionIcons[type.toLowerCase()] || BookOpen;
  const badgeMeta = sectionBadges[type.toLowerCase()] || { num: "Koleksi", bg: "bg-[#CAFF33]" };

  if (!loading && mangaList.length === 0) {
    return null;
  }

  return (
    <section className="mb-14">
      <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border-2 border-gray-900 bg-white px-4 py-3.5 shadow-nb">
        <div className="flex items-center gap-3">
          <div className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 border-gray-900 shadow-nb-sm ${badgeMeta.bg}`}>
            <IconComponent className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-[11px] font-extrabold uppercase tracking-widest text-gray-500">
              {badgeMeta.num}
            </span>
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight uppercase text-gray-900">
              {title}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setCardLayout((prev) =>
              prev === "vertical" ? "horizontal" : "vertical"
            )
          }
          className="nb-btn-white h-9 w-9 p-0"
          title={
            cardLayout === "vertical"
              ? "Tampilan baris (horizontal)"
              : "Tampilan grid (vertical)"
          }
          aria-label="Ubah mode tampilan"
        >
          {cardLayout === "vertical" ? (
            <List className="h-4 w-4" aria-hidden />
          ) : (
            <LayoutGrid className="h-4 w-4" aria-hidden />
          )}
        </button>
      </div>

      {loading ? (
        <div className="nb-card p-12 text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-900 border-t-[#6D4AFF] mx-auto" />
          <p className="text-gray-700 font-bold mt-4 text-sm">Memuat {title}...</p>
        </div>
      ) : (
        <div
          className={
            cardLayout === "vertical"
              ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5"
              : "flex flex-col gap-3"
          }
        >
          {visibleManga.map((manga) => (
            <MangaCard key={manga.id} manga={manga} cardLayout={cardLayout} />
          ))}
        </div>
      )}

      <div className="mt-7 flex justify-center">
        <button
          type="button"
          onClick={() => navigate(targetUrl)}
          className="nb-btn-white px-5 py-2.5 text-xs sm:text-sm uppercase tracking-wider"
        >
          Lihat Semua {title}
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
};

export default ComicTypeSection;
