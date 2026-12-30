import { Link, useNavigate } from "react-router-dom";
import LazyImage from "./LazyImage";
import ChapterAccessLink from "./ChapterAccessLink";
import { getImageUrl } from "../utils/api";
import { getChapterTimeAgo } from "../utils/chapterTime";

const MangaCard = ({ manga, cardLayout = "vertical", highlight = false }) => {
  const navigate = useNavigate();

  const badgeLabel = manga.hot
    ? "HOT"
    : manga.is_project
      ? "PROJECT"
      : manga.content_type
        ? String(manga.content_type).toUpperCase()
        : null;

  return (
    <div
      onClick={() => navigate(`/komik/${manga.slug}`)}
      className={`group cursor-pointer overflow-hidden rounded-2xl border-2 border-gray-900 shadow-nb transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-nb-lg ${
        highlight ? "bg-[#CAFF33]" : "bg-white"
      } ${
        cardLayout === "horizontal"
          ? "flex flex-row gap-3 p-3 sm:gap-4 sm:p-4"
          : "flex flex-col"
      }`}
    >
      {/* Cover Image */}
      <div
        className={
          cardLayout === "vertical"
            ? "relative aspect-[3/4] overflow-hidden border-b-2 border-gray-900 bg-gray-100"
            : "relative aspect-[3/4] w-[5.5rem] shrink-0 overflow-hidden rounded-xl border-2 border-gray-900 bg-gray-100 sm:w-28"
        }
      >
        <LazyImage
          src={getImageUrl(manga.cover || manga.thumbnail)}
          alt={manga.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          wrapperClassName="h-full w-full"
        />

        {badgeLabel && (
          <div className="absolute top-0 right-0 bg-gray-900 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#CAFF33] border-b-2 border-l-2 border-gray-900 rounded-bl-xl">
            {badgeLabel}
          </div>
        )}
      </div>

      {/* Info & Chapters */}
      <div
        className={
          cardLayout === "vertical"
            ? "flex flex-1 flex-col p-3.5"
            : "flex min-w-0 flex-1 flex-col justify-between gap-2 py-0.5"
        }
      >
        <div
          className={
            cardLayout === "vertical"
              ? "mb-2.5 flex min-h-[2.75rem] items-start"
              : "mb-0 flex items-start"
          }
        >
          <Link
            to={`/komik/${manga.slug}`}
            onClick={(e) => e.stopPropagation()}
            className="block w-full"
          >
            <h3
              className={`font-display font-bold line-clamp-2 text-gray-900 group-hover:text-[#6D4AFF] transition-colors ${
                cardLayout === "vertical" ? "text-xs md:text-sm" : "text-sm sm:text-base"
              }`}
            >
              {manga.title}
            </h3>
          </Link>
        </div>

        {manga.lastChapters?.length > 0 ? (
          <div
            className={
              cardLayout === "vertical"
                ? "mt-auto space-y-1.5"
                : "flex flex-col gap-1.5 sm:gap-2"
            }
          >
            {manga.lastChapters.slice(0, 3).map((chapter) => (
              <ChapterAccessLink
                key={chapter.slug}
                chapter={chapter}
                to={`/view/${chapter.slug}`}
                onClick={(e) => e.stopPropagation()}
                className={
                  cardLayout === "vertical"
                    ? "text-xs"
                    : "px-2 py-1.5 text-[11px] sm:px-2.5 sm:py-2 sm:text-xs"
                }
                label={`Chapter ${chapter.number || "N/A"}`}
                meta={getChapterTimeAgo(chapter) || null}
              />
            ))}
          </div>
        ) : (
          <div
            className={`text-xs font-semibold text-gray-500 ${
              cardLayout === "vertical" ? "mt-auto" : ""
            }`}
          >
            Belum ada chapter
          </div>
        )}
      </div>
    </div>
  );
};

export default MangaCard;
