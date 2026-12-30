import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Search,
  X,
  User,
  Menu,
  Crown,
  Home,
  Trophy,
  CalendarDays,
  FolderOpen,
  Tags,
  Mail,
  LogIn,
} from "lucide-react";
import Logo from "../assets/kingkomik-logo.jpg";
import LazyImage from "./LazyImage";
import { useAuth } from "../contexts/AuthContext";
import { apiClient, getImageUrl } from "../utils/api";

const headerIconButtonClass =
  "flex items-center justify-center rounded-xl p-2 text-sm font-bold border-2 border-gray-900 bg-white text-gray-900 shadow-nb-sm hover:bg-[#CAFF33] hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all duration-150";

const mobileSideNavItems = [
  { path: "/", label: "Beranda", icon: Home },
  // { path: "/premium", label: "Premium", icon: Crown, accent: true }, // Sementara di-hide
  { path: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { path: "/jadwal", label: "Jadwal", icon: CalendarDays },
  { path: "/library", label: "Library", icon: FolderOpen },
  { path: "/content", label: "Daftar Komik", icon: Tags },
  { path: "/contact", label: "Kontak", icon: Mail },
];

const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const searchDesktopRef = useRef(null);
  const searchMobileRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      const clickedInsideDesktop =
        searchDesktopRef.current &&
        searchDesktopRef.current.contains(event.target);
      const clickedInsideMobile =
        searchMobileRef.current &&
        searchMobileRef.current.contains(event.target);
      if (!clickedInsideDesktop && !clickedInsideMobile) {
        setShowResults(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const searchManga = async () => {
      if (searchQuery.trim().length < 2) {
        setSearchResults([]);
        setShowResults(false);
        return;
      }

      setIsSearching(true);
      try {
        const result = await apiClient.getContents({
          search: searchQuery.trim(),
          per_page: 8,
          page: 1,
        });
        if (result?.status && Array.isArray(result.data)) {
          setSearchResults(result.data);
          setShowResults(true);
        } else if (Array.isArray(result?.data?.data)) {
          setSearchResults(result.data.data);
          setShowResults(true);
        }
      } catch (error) {
        console.error("Error searching manga:", error);
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    };

    const debounceTimer = setTimeout(searchManga, 300);
    return () => clearTimeout(debounceTimer);
  }, [searchQuery]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileMenuOpen]);

  const isNavActive = (path) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  const handleMangaClick = (manga) => {
    navigate(`/komik/${manga.slug}`);
    setSearchQuery("");
    setShowResults(false);
    setMobileMenuOpen(false);
  };

  const clearSearch = () => {
    setSearchQuery("");
    setSearchResults([]);
    setShowResults(false);
  };

  const submitFullSearch = () => {
    const q = searchQuery.trim();
    if (!q) return;
    navigate(`/content?q=${encodeURIComponent(q)}`);
    setSearchQuery("");
    setShowResults(false);
    setMobileMenuOpen(false);
  };

  const handleSearchSubmit = (e) => {
    if (e.key === "Enter" && searchQuery.trim()) {
      submitFullSearch();
    }
  };

  const handleNavigate = (path) => {
    navigate(path);
    setMobileMenuOpen(false);
  };

  return (
    <>
      <header className="bg-white border-b-2 border-gray-900 fixed top-0 left-0 right-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-2.5 gap-3">
            {/* Logo */}
            <div className="flex items-center flex-shrink-0">
              <button
                type="button"
                onClick={() => handleNavigate("/")}
                className="flex items-center focus:outline-none"
                aria-label="KingKomik Beranda"
              >
                <img
                  src={Logo}
                  alt="KingKomik"
                  className="h-11 sm:h-12 w-auto object-contain rounded-lg"
                />
              </button>
            </div>

            {/* Navigation Links - Desktop */}
            <nav className="hidden lg:flex items-center gap-1.5">
              {[
                { path: "/", label: "Beranda" },
                { path: "/content", label: "Daftar Komik" },
                { path: "/populer", label: "Populer" },
                { path: "/jadwal", label: "Jadwal" },
                { path: "/library", label: "Library" },
                { path: "/leaderboard", label: "Rank" },
                // { path: "/premium", label: "Premium", badge: "VIP" }, // Sementara di-hide
              ].map((item) => {
                const active = isNavActive(item.path);
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleNavigate(item.path)}
                    className={`relative inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold transition-all duration-150 ${
                      active
                        ? "bg-gray-900 text-white shadow-nb-sm"
                        : "text-gray-800 hover:bg-[#CAFF33] hover:text-gray-900"
                    }`}
                  >
                    {item.label}
                    {item.badge && (
                      <span className="px-1.5 py-0.5 text-[10px] font-extrabold bg-[#CAFF33] text-gray-900 border border-gray-900 rounded-md leading-none">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-2.5">
              {/* Search Bar - Desktop */}
              <div
                className="hidden lg:block w-52 relative"
                ref={searchDesktopRef}
              >
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Cari komik..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={handleSearchSubmit}
                    onFocus={() =>
                      searchQuery.length >= 2 && setShowResults(true)
                    }
                    className="w-full pl-9 pr-8 py-2 border-2 border-gray-900 rounded-xl bg-[#FBF8F1] focus:bg-white focus:outline-none text-gray-900 placeholder:text-gray-500 text-sm font-medium shadow-nb-sm"
                  />
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-900 pointer-events-none" />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={clearSearch}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 hover:bg-gray-200 rounded transition-colors"
                    >
                      <X className="h-3.5 w-3.5 text-gray-700" />
                    </button>
                  )}
                </div>

                {/* Search Results Dropdown */}
                {showResults && (
                  <div className="absolute top-full mt-2 w-80 right-0 bg-white rounded-2xl shadow-nb-lg border-2 border-gray-900 max-h-96 overflow-y-auto z-50">
                    {isSearching ? (
                      <div className="p-4 text-center text-sm font-semibold text-gray-600">
                        Mencari komik...
                      </div>
                    ) : searchResults.length > 0 ? (
                      <div className="py-2 divide-y divide-gray-200">
                        {searchResults.map((manga) => (
                          <button
                            key={manga.id}
                            onClick={() => handleMangaClick(manga)}
                            className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-[#CAFF33]/40 transition-colors text-left"
                          >
                            <LazyImage
                              src={getImageUrl(manga.cover || manga.thumbnail)}
                              alt={manga.title}
                              className="w-11 h-14 object-cover rounded-lg border-2 border-gray-900 flex-shrink-0"
                              wrapperClassName="w-11 h-14 flex-shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <h4 className="font-bold text-gray-900 text-sm line-clamp-1">
                                {manga.title}
                              </h4>
                              <p className="text-xs text-gray-600 line-clamp-1">
                                {manga.content_type || "Komik"} • {manga.status || "Ongoing"}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="p-4 text-center text-sm font-semibold text-gray-500">
                        Tidak ada hasil ditemukan
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Mobile Search Toggle */}
              <button
                type="button"
                onClick={() => setMobileSearchOpen((prev) => !prev)}
                className={`lg:hidden ${headerIconButtonClass}`}
                aria-label="Cari Komik"
                title="Cari Komik"
              >
                <Search className="h-4 w-4 text-gray-900" aria-hidden />
              </button>

              {/* Account / Masuk CTA Button */}
              <button
                type="button"
                onClick={() => handleNavigate(isAuthenticated ? "/akun" : "/login")}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold border-2 border-gray-900 bg-[#6D4AFF] text-white shadow-nb-sm hover:bg-[#5B3DF5] hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all duration-150"
              >
                {isAuthenticated ? (
                  <>
                    <User className="h-4 w-4" aria-hidden />
                    <span className="max-w-[100px] truncate">{user?.username || "Akun"}</span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" aria-hidden />
                    <span>Masuk</span>
                  </>
                )}
              </button>

              {/* Mobile Menu Toggle */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className={`lg:hidden ${headerIconButtonClass}`}
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? (
                  <X className="h-5 w-5" aria-hidden />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden />
                )}
              </button>
            </div>
          </div>

          {/* Search — mobile */}
          {mobileSearchOpen && (
            <div className="lg:hidden pb-3 relative" ref={searchMobileRef}>
              <div className="flex gap-2 items-stretch">
                <div className="relative flex-1 min-w-0">
                  <input
                    type="text"
                    placeholder="Cari komik..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={handleSearchSubmit}
                    onFocus={() =>
                      searchQuery.length >= 2 && setShowResults(true)
                    }
                    autoFocus
                    className="w-full pl-9 pr-9 py-2 border-2 border-gray-900 rounded-xl bg-[#FBF8F1] focus:bg-white focus:outline-none text-gray-900 text-sm font-medium shadow-nb-sm"
                  />
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-900 pointer-events-none" />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={clearSearch}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-200 rounded transition-colors"
                    >
                      <X className="h-4 w-4 text-gray-700" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={submitFullSearch}
                  disabled={!searchQuery.trim()}
                  className="flex-shrink-0 px-3.5 rounded-xl border-2 border-gray-900 bg-[#6D4AFF] hover:bg-[#5B3DF5] disabled:opacity-50 text-white font-bold shadow-nb-sm flex items-center justify-center"
                  aria-label="Cari"
                >
                  <Search className="h-4 w-4" />
                </button>
              </div>

              {showResults && (
                <div className="absolute top-full mt-2 w-full bg-white rounded-2xl shadow-nb-lg border-2 border-gray-900 max-h-96 overflow-y-auto z-50">
                  {isSearching ? (
                    <div className="p-4 text-center text-sm font-semibold text-gray-600">
                      Mencari komik...
                    </div>
                  ) : searchResults.length > 0 ? (
                    <div className="py-2 divide-y divide-gray-200">
                      {searchResults.map((manga) => (
                        <button
                          key={manga.id}
                          onClick={() => handleMangaClick(manga)}
                          className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-[#CAFF33]/40 transition-colors text-left"
                        >
                          <LazyImage
                            src={getImageUrl(manga.cover || manga.thumbnail)}
                            alt={manga.title}
                            className="w-11 h-14 object-cover rounded-lg border-2 border-gray-900 flex-shrink-0"
                            wrapperClassName="w-11 h-14 flex-shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <h4 className="font-bold text-gray-900 text-sm line-clamp-1">
                              {manga.title}
                            </h4>
                            <p className="text-xs text-gray-600 line-clamp-1">
                              {manga.content_type || "Komik"} • {manga.status || "Ongoing"}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 text-center text-sm font-semibold text-gray-500">
                      Tidak ada hasil ditemukan
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Mobile side drawer */}
      <div className="lg:hidden" aria-hidden={!mobileMenuOpen}>
        <button
          type="button"
          aria-label="Tutup menu"
          onClick={() => setMobileMenuOpen(false)}
          className={`fixed inset-0 z-[90] bg-black/50 backdrop-blur-[2px] transition-opacity duration-300 ${
            mobileMenuOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        />

        <aside
          className={`fixed top-0 left-0 z-[100] flex h-full w-[min(19rem,88vw)] flex-col bg-[#FBF8F1] border-r-2 border-gray-900 shadow-nb-lg transition-transform duration-300 ease-out ${
            mobileMenuOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
          }`}
          style={{
            paddingTop: "env(safe-area-inset-top)",
            paddingBottom: "calc(4.5rem + env(safe-area-inset-bottom, 0px))",
          }}
        >
          <div className="flex items-center justify-between border-b-2 border-gray-900 bg-white px-4 py-3.5">
            <img src={Logo} alt="KingKomik" className="h-8 w-auto rounded-lg" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className={headerIconButtonClass}
              aria-label="Tutup menu"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4">
            <p className="mb-2 px-2 text-[11px] font-extrabold uppercase tracking-wider text-gray-500">
              Menu Utama
            </p>
            <ul className="flex flex-col gap-2">
              {mobileSideNavItems.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item.path);
                return (
                  <li key={item.path}>
                    <button
                      type="button"
                      onClick={() => handleNavigate(item.path)}
                      className={`flex w-full items-center gap-3 rounded-xl border-2 px-3.5 py-2.5 text-left text-sm font-bold transition-all duration-150 ${
                        active
                          ? "border-gray-900 bg-[#CAFF33] text-gray-900 shadow-nb-sm"
                          : "border-transparent text-gray-800 hover:border-gray-900 hover:bg-white"
                      }`}
                    >
                      <Icon
                        className={`h-5 w-5 shrink-0 ${
                          item.accent ? "text-[#6D4AFF]" : ""
                        }`}
                        strokeWidth={2.25}
                        aria-hidden
                      />
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="border-t-2 border-gray-900 bg-white p-3">
            <button
              type="button"
              onClick={() => handleNavigate(isAuthenticated ? "/akun" : "/login")}
              className="w-full nb-btn-primary py-3 text-sm"
            >
              <User className="h-4 w-4 shrink-0" aria-hidden />
              {isAuthenticated ? "Akun Saya" : "Masuk / Daftar"}
            </button>
          </div>
        </aside>
      </div>
    </>
  );
};

export default Header;
