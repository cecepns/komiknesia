import { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useNavigate } from "react-router-dom";
import { Search, Sparkles, ChevronLeft, ChevronRight } from "lucide-react";
import crownImage from "../assets/leaderboard/crown.png";
import { apiClient, getImageUrl } from "../utils/api";
import { useAuth } from "../contexts/AuthContext";
import LiveChatWidget from "../components/LiveChatWidget";

function avatarSeed(name) {
  const colors = [
    "bg-[#6D4AFF] text-white",
    "bg-[#CAFF33] text-gray-900",
    "bg-[#FFD43B] text-gray-900",
    "bg-emerald-400 text-gray-900",
    "bg-sky-400 text-gray-900",
    "bg-pink-400 text-gray-900",
  ];
  const total = (name || "U").split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return colors[total % colors.length];
}

function getLevelBadgeStyle(level) {
  const lvl = Number(level) || 1;
  if (lvl >= 6) {
    return {
      label: `LVL ${lvl} • MYTHIC`,
      badgeClass: "bg-[#6D4AFF] text-white border-2 border-gray-900 shadow-nb-sm",
    };
  }
  if (lvl >= 5) {
    return {
      label: `LVL ${lvl} • CHAMPION`,
      badgeClass: "bg-[#FFD43B] text-gray-900 border-2 border-gray-900 shadow-nb-sm",
    };
  }
  if (lvl >= 4) {
    return {
      label: `LVL ${lvl} • WARRIOR`,
      badgeClass: "bg-orange-400 text-gray-900 border-2 border-gray-900 shadow-nb-sm",
    };
  }
  if (lvl >= 3) {
    return {
      label: `LVL ${lvl} • ELITE`,
      badgeClass: "bg-sky-300 text-gray-900 border-2 border-gray-900 shadow-nb-sm",
    };
  }
  return {
    label: `LVL ${lvl} • RECRUIT`,
    badgeClass: "bg-[#CAFF33] text-gray-900 border-2 border-gray-900 shadow-nb-sm",
  };
}

const Leaderboard = () => {
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [currentUserRank, setCurrentUserRank] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [brokenImageIds, setBrokenImageIds] = useState(() => new Set());
  const { user } = useAuth();
  const navigate = useNavigate();
  const ITEMS_PER_PAGE = 20;

  useEffect(() => {
    const loadLeaderboard = async () => {
      try {
        setLoading(true);
        setError("");
        const res = await apiClient.getLeaderboard({ page: currentPage, limit: ITEMS_PER_PAGE });
        setLeaderboardData(res?.data || []);
        setCurrentUserRank(res?.current_user || null);
        setTotalUsers(Number(res?.total_users || 0));
        setTotalPages(Number(res?.total_pages || 1));
      } catch (e) {
        setError(e?.message || "Gagal memuat leaderboard");
      } finally {
        setLoading(false);
      }
    };
    loadLeaderboard();
  }, [currentPage]);

  const filteredLeaderboard = useMemo(() => {
    if (!searchQuery.trim()) return leaderboardData;
    const q = searchQuery.toLowerCase().trim();
    return leaderboardData.filter(
      (item) =>
        (item.name && item.name.toLowerCase().includes(q)) ||
        (item.username && item.username.toLowerCase().includes(q))
    );
  }, [leaderboardData, searchQuery]);

  const topThree = useMemo(() => leaderboardData.slice(0, 3), [leaderboardData]);
  const firstPlace = topThree[0];
  const secondPlace = topThree[1];
  const thirdPlace = topThree[2];

  const markImageBroken = (id) => {
    if (!id) return;
    setBrokenImageIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  return (
    <div className="min-h-screen text-gray-900 pt-4 md:pt-8 pb-24">
      <Helmet>
        <title>Leaderboard | KingKomik</title>
        <meta
          name="description"
          content="Lihat leaderboard komunitas KingKomik dan cek posisi peringkatmu hari ini."
        />
      </Helmet>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header Title */}
        <div className="text-center pt-2">
          <span className="nb-badge bg-[#CAFF33] text-gray-900 shadow-nb-sm">
            <Sparkles className="h-3.5 w-3.5 mr-1" /> Peringkat Komunitas KingKomik
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-gray-900 mt-3 tracking-tight uppercase">
            Leaderboard Pembaca
          </h1>
          {totalUsers > 0 && (
            <p className="text-xs sm:text-sm text-gray-600 font-semibold mt-1">
              Total {totalUsers.toLocaleString()} pembaca aktif bulan ini
              {currentUserRank?.rank ? ` • Peringkat kamu: #${currentUserRank.rank}` : ""}
            </p>
          )}
        </div>

        {/* 1. TOP 3 PODIUM CARDS */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end animate-pulse">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-64 rounded-2xl bg-white border-2 border-gray-900 shadow-nb" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end pt-4">
            {/* RANK 2 */}
            {secondPlace && (
              <div
                onClick={() => secondPlace.username && navigate(`/profile/${encodeURIComponent(secondPlace.username)}`)}
                className="relative nb-card nb-card-hover p-6 text-center cursor-pointer order-2 md:order-1"
              >
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-gray-900 bg-gray-200 text-gray-900 font-extrabold text-sm shadow-nb-sm">
                  2
                </div>
                <div className="relative mx-auto mb-3 mt-2 h-20 w-20 rounded-full border-2 border-gray-900 overflow-hidden shadow-nb-sm">
                  {secondPlace.profile_image && !brokenImageIds.has(secondPlace.id) ? (
                    <img
                      src={getImageUrl(secondPlace.profile_image)}
                      alt={secondPlace.name}
                      className="h-full w-full object-cover"
                      onError={() => markImageBroken(secondPlace.id)}
                    />
                  ) : (
                    <div className={`h-full w-full ${avatarSeed(secondPlace.name)} flex items-center justify-center text-xl font-black`}>
                      {secondPlace.name.charAt(0)}
                    </div>
                  )}
                </div>
                <h3 className="font-display text-base font-bold text-gray-900 truncate">{secondPlace.name}</h3>
                <p className="text-xs font-semibold text-gray-500 truncate">@{secondPlace.username || "user"}</p>

                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border-2 border-gray-900 bg-[#FBF8F1] p-2.5 text-center">
                  <div>
                    <p className="text-[10px] uppercase font-extrabold text-gray-500">Level</p>
                    <p className="text-xs font-black text-gray-900 mt-0.5">{secondPlace.level || 1}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-extrabold text-gray-500">XP Bulanan</p>
                    <p className="text-xs font-black text-[#6D4AFF] mt-0.5">{(secondPlace.points || 0).toLocaleString()}</p>
                  </div>
                </div>
              </div>
            )}

            {/* RANK 1 (JUARA UTAMA) */}
            {firstPlace && (
              <div
                onClick={() => firstPlace.username && navigate(`/profile/${encodeURIComponent(firstPlace.username)}`)}
                className="relative rounded-2xl border-2 border-gray-900 bg-[#CAFF33] shadow-nb-lg p-7 text-center cursor-pointer transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 order-1 md:order-2"
              >
                <div className="absolute -top-6 left-1/2 -translate-x-1/2 flex items-center justify-center">
                  <img src={crownImage} alt="Mahkota" className="h-9 w-9 drop-shadow-md" />
                </div>
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-gray-900 bg-[#FFD43B] text-gray-900 font-black text-sm shadow-nb-sm mt-4">
                  1
                </div>
                <div className="relative mx-auto mb-3 h-24 w-24 rounded-full border-4 border-gray-900 overflow-hidden shadow-nb mt-4 bg-white">
                  {firstPlace.profile_image && !brokenImageIds.has(firstPlace.id) ? (
                    <img
                      src={getImageUrl(firstPlace.profile_image)}
                      alt={firstPlace.name}
                      className="h-full w-full object-cover"
                      onError={() => markImageBroken(firstPlace.id)}
                    />
                  ) : (
                    <div className={`h-full w-full ${avatarSeed(firstPlace.name)} flex items-center justify-center text-2xl font-black`}>
                      {firstPlace.name.charAt(0)}
                    </div>
                  )}
                </div>
                <h3 className="font-display text-lg font-extrabold text-gray-900 truncate">{firstPlace.name}</h3>
                <p className="text-xs text-gray-800 font-bold truncate">@{firstPlace.username || "user"}</p>

                <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl border-2 border-gray-900 bg-white p-3 text-center shadow-nb-sm">
                  <div>
                    <p className="text-[10px] uppercase font-extrabold text-gray-500">Level</p>
                    <p className="text-sm font-black text-gray-900 mt-0.5">{firstPlace.level || 1}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-extrabold text-gray-500">XP Bulanan</p>
                    <p className="text-sm font-black text-[#6D4AFF] mt-0.5">{(firstPlace.points || 0).toLocaleString()}</p>
                  </div>
                </div>
              </div>
            )}

            {/* RANK 3 */}
            {thirdPlace && (
              <div
                onClick={() => thirdPlace.username && navigate(`/profile/${encodeURIComponent(thirdPlace.username)}`)}
                className="relative nb-card nb-card-hover p-6 text-center cursor-pointer order-3"
              >
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-gray-900 bg-amber-300 text-gray-900 font-extrabold text-sm shadow-nb-sm">
                  3
                </div>
                <div className="relative mx-auto mb-3 mt-2 h-20 w-20 rounded-full border-2 border-gray-900 overflow-hidden shadow-nb-sm">
                  {thirdPlace.profile_image && !brokenImageIds.has(thirdPlace.id) ? (
                    <img
                      src={getImageUrl(thirdPlace.profile_image)}
                      alt={thirdPlace.name}
                      className="h-full w-full object-cover"
                      onError={() => markImageBroken(thirdPlace.id)}
                    />
                  ) : (
                    <div className={`h-full w-full ${avatarSeed(thirdPlace.name)} flex items-center justify-center text-xl font-black`}>
                      {thirdPlace.name.charAt(0)}
                    </div>
                  )}
                </div>
                <h3 className="font-display text-base font-bold text-gray-900 truncate">{thirdPlace.name}</h3>
                <p className="text-xs font-semibold text-gray-500 truncate">@{thirdPlace.username || "user"}</p>

                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border-2 border-gray-900 bg-[#FBF8F1] p-2.5 text-center">
                  <div>
                    <p className="text-[10px] uppercase font-extrabold text-gray-500">Level</p>
                    <p className="text-xs font-black text-gray-900 mt-0.5">{thirdPlace.level || 1}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-extrabold text-gray-500">XP Bulanan</p>
                    <p className="text-xs font-black text-[#6D4AFF] mt-0.5">{(thirdPlace.points || 0).toLocaleString()}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. SEARCH BAR */}
        <div className="nb-card p-3 sm:p-4">
          <div className="relative flex items-center">
            <Search className="absolute left-3.5 h-4 w-4 text-gray-900" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari username..."
              className="w-full rounded-xl border-2 border-gray-900 bg-[#FBF8F1] focus:bg-white pl-10 pr-4 py-2.5 text-sm font-semibold text-gray-900 placeholder-gray-500 focus:outline-none"
            />
          </div>
        </div>

        {/* 3. USER RANK LIST TABLE */}
        <div className="nb-card overflow-hidden">
          <div className="hidden sm:grid grid-cols-12 gap-3 px-6 py-4 border-b-2 border-gray-900 bg-[#FBF8F1] text-[11px] font-extrabold uppercase tracking-wider text-gray-700">
            <div className="col-span-1">Rank</div>
            <div className="col-span-5">Pengguna</div>
            <div className="col-span-3 text-center">Tingkatan Level</div>
            <div className="col-span-3 text-right">XP Bulan Ini</div>
          </div>

          <div className="divide-y-2 divide-gray-900/15">
            {loading ? (
              <div className="p-6 space-y-4">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="h-12 rounded-xl bg-gray-100 animate-pulse" />
                ))}
              </div>
            ) : error ? (
              <div className="p-8 text-center text-red-600 text-sm font-bold">{error}</div>
            ) : filteredLeaderboard.length === 0 ? (
              <div className="p-8 text-center text-gray-600 text-sm font-bold">
                Tidak ada data pengguna ditemukan.
              </div>
            ) : (
              filteredLeaderboard.map((player) => {
                const isUserRow = player.id === user?.id;
                const { label: badgeLabel, badgeClass } = getLevelBadgeStyle(player.level);

                return (
                  <Link
                    key={player.id || player.rank}
                    to={player.username ? `/profile/${encodeURIComponent(player.username)}` : "#"}
                    className={`flex flex-col sm:grid sm:grid-cols-12 gap-3 px-4 sm:px-6 py-4 transition-colors items-center ${
                      isUserRow
                        ? "bg-[#CAFF33]/50 border-l-4 border-l-[#6D4AFF]"
                        : "hover:bg-[#FBF8F1]"
                    }`}
                  >
                    {/* Rank Number */}
                    <div className="col-span-1 flex items-center gap-2 sm:justify-start w-full sm:w-auto">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-xl border-2 border-gray-900 font-black text-xs shadow-nb-sm ${
                          player.rank === 1
                            ? "bg-[#FFD43B] text-gray-900"
                            : player.rank === 2
                              ? "bg-gray-200 text-gray-900"
                              : player.rank === 3
                                ? "bg-amber-300 text-gray-900"
                                : "bg-white text-gray-900"
                        }`}
                      >
                        {player.rank}
                      </div>
                      <span className="sm:hidden text-xs text-gray-600 font-bold">
                        Rank #{player.rank}
                      </span>
                    </div>

                    {/* User Info */}
                    <div className="col-span-5 flex items-center gap-3 w-full">
                      <div className="h-10 w-10 shrink-0 rounded-full overflow-hidden border-2 border-gray-900">
                        {player.profile_image && !brokenImageIds.has(player.id) ? (
                          <img
                            src={getImageUrl(player.profile_image)}
                            alt={player.name}
                            className="h-full w-full object-cover"
                            onError={() => markImageBroken(player.id)}
                          />
                        ) : (
                          <div className={`h-full w-full ${avatarSeed(player.name)} flex items-center justify-center font-extrabold text-sm`}>
                            {player.name.charAt(0)}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="font-bold text-gray-900 text-sm truncate">{player.name}</p>
                          {player.role === "vip" || player.membership_active ? (
                            <span className="rounded-md bg-[#FFD43B] px-1.5 py-0.5 text-[9px] font-black text-gray-900 border border-gray-900">
                              VIP
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs font-medium text-gray-500 truncate">
                          @{player.username || "user"}
                        </p>
                      </div>
                    </div>

                    {/* Level Badge */}
                    <div className="col-span-3 flex justify-start sm:justify-center w-full">
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold tracking-wide uppercase ${badgeClass}`}>
                        {badgeLabel}
                      </span>
                    </div>

                    {/* XP */}
                    <div className="col-span-3 flex items-center justify-between sm:justify-end gap-2 w-full text-right">
                      <p className="text-sm font-black text-[#6D4AFF]">
                        {(player.points || 0).toLocaleString()}{" "}
                        <span className="text-[10px] text-gray-500 font-bold">XP</span>
                      </p>
                    </div>
                  </Link>
                );
              })
            )}
          </div>

          {/* Pagination Controls */}
          {!loading && !error && totalPages > 1 && (
            <div className="px-6 py-4 border-t-2 border-gray-900 bg-[#FBF8F1] flex items-center justify-between gap-3 text-sm">
              <button
                type="button"
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage <= 1}
                className="nb-btn-white px-3.5 py-1.5 text-xs disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Sebelumnya</span>
              </button>
              <span className="text-xs font-extrabold text-gray-700">
                Halaman {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={currentPage >= totalPages}
                className="nb-btn-white px-3.5 py-1.5 text-xs disabled:opacity-40"
              >
                <span>Berikutnya</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      <LiveChatWidget />
    </div>
  );
};

export default Leaderboard;
