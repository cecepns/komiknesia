import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, ChevronRight, LayoutGrid, List } from "lucide-react";
import AdBanner from "./AdBanner";
import MangaCard from "./MangaCard";
import { useAds } from "../hooks/useAds";
import { useIsMdUp } from "../hooks/useIsMdUp";
import { apiClient } from "../utils/api";

const UpdateSection = () => {
  const navigate = useNavigate();
  const isMdUp = useIsMdUp();
  const [mangaList, setMangaList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cardLayout, setCardLayout] = useState("vertical");
  const { ads: updateTopAds } = useAds("update-top");

  const visibleManga = isMdUp ? mangaList.slice(0, 15) : mangaList.slice(0, 8);

  const fetchUpdateManga = useCallback(async () => {
    try {
      setLoading(true);
      const response = await apiClient.getContents({
        page: 1,
        per_page: 15,
        orderBy: "Update",
      });

      if (response.status && response.data) {
        setMangaList(response.data);
      } else {
        setMangaList([]);
      }
    } catch (error) {
      console.error("Error fetching update manga:", error);
      setMangaList([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUpdateManga();
  }, [fetchUpdateManga]);

  return (
    <>
      {updateTopAds.length > 0 && (
        <div className="mb-8">
          <AdBanner ads={updateTopAds} layout="grid" columns={2} />
        </div>
      )}
      <section className="mb-14">
        {/* Neo-Brutalist Section Header */}
        <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border-2 border-gray-900 bg-white px-4 py-3.5 shadow-nb">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-gray-900 bg-[#6D4AFF] shadow-nb-sm">
              <Clock className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="block text-[11px] font-extrabold uppercase tracking-widest text-gray-500">
                02 / Rilis Terbaru
              </span>
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight uppercase text-gray-900">
                UPDATE TERBARU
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

        {/* Manga Grid */}
        {loading ? (
          <div className="nb-card p-12 text-center">
            <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-900 border-t-[#6D4AFF] mx-auto" />
            <p className="text-gray-700 font-bold mt-4 text-sm">Memuat komik terbaru...</p>
          </div>
        ) : mangaList.length === 0 ? (
          <div className="nb-card p-12 text-center">
            <p className="text-gray-700 font-bold">
              Belum ada komik update terbaru. Silakan sync dari Admin &rarr; Komiku Sync.
            </p>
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
            onClick={() => navigate("/content?order=Update")}
            className="nb-btn-lime px-5 py-2.5 text-xs sm:text-sm uppercase tracking-wider"
          >
            Lihat Semua Update
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </>
  );
};

export default UpdateSection;
