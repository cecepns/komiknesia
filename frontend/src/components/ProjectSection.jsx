import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { FolderKanban, ChevronRight, LayoutGrid, List } from "lucide-react";
import AdBanner from "./AdBanner";
import MangaCard from "./MangaCard";
import { useAds } from "../hooks/useAds";
import { useIsMdUp } from "../hooks/useIsMdUp";
import { apiClient } from "../utils/api";

const ProjectSection = () => {
  const navigate = useNavigate();
  const isMdUp = useIsMdUp();
  const [mangaList, setMangaList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cardLayout, setCardLayout] = useState("vertical");
  const { ads: projectTopAds } = useAds("project-top");

  const visibleManga = isMdUp ? mangaList.slice(0, 10) : mangaList.slice(0, 6);

  const fetchProjectManga = useCallback(async () => {
    try {
      setLoading(true);
      const response = await apiClient.getContents({
        page: 1,
        per_page: 10,
        project: "true",
      });

      if (response.status && response.data) {
        setMangaList(response.data);
      } else {
        setMangaList([]);
      }
    } catch (error) {
      console.error("Error fetching project manga:", error);
      setMangaList([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjectManga();
  }, [fetchProjectManga]);

  const projectTopBanner =
    projectTopAds.length > 0 ? (
      <div className="mb-8">
        <AdBanner ads={projectTopAds} layout="grid" columns={2} />
      </div>
    ) : null;

  if (loading || mangaList.length === 0) {
    return projectTopBanner;
  }

  return (
    <>
      {projectTopBanner}
      <section className="mb-14">
        {/* Neo-Brutalist Section Header */}
        <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border-2 border-gray-900 bg-white px-4 py-3.5 shadow-nb">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-gray-900 bg-[#CAFF33] shadow-nb-sm">
              <FolderKanban className="h-5 w-5 text-gray-900" />
            </div>
            <div>
              <span className="block text-[11px] font-extrabold uppercase tracking-widest text-gray-500">
                01 / Eksklusif
              </span>
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight uppercase text-gray-900">
                PROJEK PILIHAN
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

        <div className="mt-7 flex justify-center">
          <button
            type="button"
            onClick={() => navigate("/content?project=true")}
            className="nb-btn-primary px-5 py-2.5 text-xs sm:text-sm uppercase tracking-wider"
          >
            Lihat Semua Projek
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </>
  );
};

export default ProjectSection;
