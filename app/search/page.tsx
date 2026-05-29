"use client";

import { useState, useEffect, memo, useCallback, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  Loader2,
  Film,
  Tv,
  Users,
  Layout,
  X,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
} from "lucide-react";
import { getSearchFilter } from "@/Service/fetchMovie";
import MovieCardSkeleton from "@/components/MovieCardSkeleton";
import { Movie } from "@/types/movie.";
import MovieCard from "@/components/movieCard";
import { useStore } from "@/store/useStore";
import { useShallow } from "zustand/react/shallow";
import CastsCard from "@/components/CastsCard";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import { Metadata } from "../Metadata";

const contentTypes = [
  { value: "movie", label: "Movies", icon: Film },
  { value: "tv", label: "TV Shows", icon: Tv },
  { value: "person", label: "People", icon: Users },
  { value: "multi", label: "All", icon: Layout },
];

const MIN_QUERY_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 350;
const AUTOCOMPLETE_DEBOUNCE_MS = 200;

const SearchResultsPage = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [autocompleteQuery, setAutocompleteQuery] = useState("");
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const [selectedAutocompleteIndex, setSelectedAutocompleteIndex] =
    useState(-1);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { selectedType, setSelectedType } = useStore(
    useShallow((state) => ({
      selectedType: state.selectedType,
      setSelectedType: state.setSelectedType,
    }))
  );

  // Autocomplete dengan debounce 200ms (lebih cepat dari main search)
  const { data: autocompleteData, isLoading: isAutocompleteLoading } = useQuery(
    {
      queryKey: ["autocomplete", autocompleteQuery, selectedType],
      queryFn: () => getSearchFilter(autocompleteQuery, selectedType, "1"),
      enabled: autocompleteQuery.length > MIN_QUERY_LENGTH && showAutocomplete,
      staleTime: 2 * 60 * 1000,
    }
  );

  // Main search dengan debounce 350ms
  const { data, isLoading, isError } = useQuery({
    queryKey: ["searchMovies", debouncedQuery, selectedType, page],
    queryFn: () =>
      getSearchFilter(debouncedQuery, selectedType, page.toString()),
    enabled: debouncedQuery.length > MIN_QUERY_LENGTH,
    staleTime: 5 * 60 * 1000,
  });

  // Debounce untuk autocomplete (200ms)
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length <= MIN_QUERY_LENGTH) {
      setAutocompleteQuery("");
      return;
    }
    const t = setTimeout(
      () => setAutocompleteQuery(trimmed),
      AUTOCOMPLETE_DEBOUNCE_MS
    );
    return () => clearTimeout(t);
  }, [searchQuery]);

  // Debounce untuk main search (350ms)
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length <= MIN_QUERY_LENGTH) {
      setDebouncedQuery("");
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedQuery(trimmed);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Close autocomplete when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowAutocomplete(false);
        setSelectedAutocompleteIndex(-1);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Global "/" shortcut to focus search
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if (e.key === "/" && !isTyping) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  const allMovies = useMemo(() => {
    if (!data?.results) return [];
    const seen = new Set<number>();
    return data.results.filter((movie: Movie) => {
      if (seen.has(movie.id)) return false;
      seen.add(movie.id);
      return true;
    });
  }, [data?.results]);

  const autocompleteSuggestions = useMemo(() => {
    if (!autocompleteData?.results) return [];
    return autocompleteData.results.slice(0, 5);
  }, [autocompleteData?.results]);

  const typeSearch = useMemo(() => {
    switch (selectedType) {
      case "movie":
        return "🎬";
      case "tv":
        return "📺";
      case "person":
        return "👤";
      default:
        return "🔍";
    }
  }, [selectedType]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    setShowAutocomplete(true);
    setSelectedAutocompleteIndex(-1);
  }, []);

  const handleClear = useCallback(() => {
    setSearchQuery("");
    setDebouncedQuery("");
    setAutocompleteQuery("");
    setPage(1);
    setShowAutocomplete(false);
    setSelectedAutocompleteIndex(-1);
    inputRef.current?.focus();
  }, []);

  const handleSelectSuggestion = useCallback((item: Movie) => {
    const title = item.title || item.name || "";
    setSearchQuery(title);
    setDebouncedQuery(title);
    setShowAutocomplete(false);
    setSelectedAutocompleteIndex(-1);
    setPage(1);
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!showAutocomplete || autocompleteSuggestions.length === 0) {
        if (e.key === "Escape") (e.target as HTMLInputElement).blur();
        return;
      }
      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setSelectedAutocompleteIndex((prev) =>
            prev < autocompleteSuggestions.length - 1 ? prev + 1 : prev
          );
          break;
        case "ArrowUp":
          e.preventDefault();
          setSelectedAutocompleteIndex((prev) => (prev > 0 ? prev - 1 : -1));
          break;
        case "Enter":
          e.preventDefault();
          if (selectedAutocompleteIndex >= 0) {
            handleSelectSuggestion(
              autocompleteSuggestions[selectedAutocompleteIndex]
            );
          } else {
            setShowAutocomplete(false);
          }
          break;
        case "Escape":
          setShowAutocomplete(false);
          setSelectedAutocompleteIndex(-1);
          break;
      }
    },
    [
      showAutocomplete,
      autocompleteSuggestions,
      selectedAutocompleteIndex,
      handleSelectSuggestion,
    ]
  );

  const handlePageChange = useCallback((newPage: number) => {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const totalPages = data?.total_pages || 0;
  const currentPage = page;

  const paginationRange = useMemo(() => {
    const range = [];
    const maxPages = 5;
    const startPage = Math.max(1, currentPage - Math.floor(maxPages / 2));
    const endPage = Math.min(totalPages, startPage + maxPages - 1);
    for (let i = startPage; i <= endPage; i++) range.push(i);
    return range;
  }, [currentPage, totalPages]);

  const getItemTitle = (item: Movie) => item.title || item.name || "Unknown";
  const getItemYear = (item: Movie) => {
    const date = item.release_date || item.first_air_date;
    return date ? new Date(date).getFullYear() : "";
  };

  const isTyping = searchQuery.trim().length > MIN_QUERY_LENGTH;
  const isSearching =
    isTyping && searchQuery.trim() !== debouncedQuery && !isLoading;

  return (
    <>
      <Metadata
        seoTitle="Search"
        seoDescription={`Discover ${typeSearch} results for "${searchQuery}"`}
        seoKeywords={`search, ${searchQuery}, ${selectedType}`}
      />
      <div className="min-h-screen">
        {/* Search Header */}
        <div className="sticky top-0 z-50 bg-black/90 shadow-xl animate-fade-in">
          <div className="container mx-auto px-4 py-6">
            <div ref={searchRef} className="relative max-w-2xl mx-auto">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 z-10">
                {searchQuery ? (
                  <X
                    onClick={handleClear}
                    className="stroke-slate-400 h-5 w-5 text-slate-400 cursor-pointer transition-all duration-200 hover:text-red-400"
                  />
                ) : (
                  <Search className="h-5 w-5 text-slate-400" />
                )}
              </div>

              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                onFocus={() =>
                  searchQuery.length > MIN_QUERY_LENGTH &&
                  setShowAutocomplete(true)
                }
                placeholder={`Search ${selectedType}... (tekan / untuk fokus)`}
                className="w-full pl-10 pr-12 py-3 rounded-lg bg-[#222222]/50 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent transition-all duration-200"
                autoFocus
                autoComplete="off"
                aria-label="Search"
              />

              {/* Loading dot */}
              {isSearching && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <Loader2 className="h-4 w-4 text-green-400 animate-spin" />
                </div>
              )}

              {/* Autocomplete Dropdown — CSS only, no framer-motion */}
              {showAutocomplete && searchQuery.length > MIN_QUERY_LENGTH && (
                <div className="absolute w-full mt-2 bg-[#1a1a1a]/95 backdrop-blur-xl border border-slate-700 rounded-lg overflow-hidden shadow-2xl animate-fade-in">
                  {isAutocompleteLoading ? (
                    <div className="p-4 flex items-center justify-center gap-2 text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="text-sm">Searching...</span>
                    </div>
                  ) : autocompleteSuggestions.length > 0 ? (
                    <ul className="max-h-80 overflow-y-auto" role="listbox">
                      {autocompleteSuggestions.map(
                        (item: Movie, index: number) => {
                          const isSelected =
                            index === selectedAutocompleteIndex;
                          const isPerson =
                            selectedType === "person" ||
                            item.media_type === "person";
                          return (
                            <li key={item.id}>
                              <button
                                onClick={() => handleSelectSuggestion(item)}
                                className={`w-full px-4 py-3 flex items-center gap-3 transition-colors text-left ${
                                  isSelected
                                    ? "bg-green-500/20"
                                    : "hover:bg-slate-800/50"
                                }`}
                                role="option"
                                aria-selected={isSelected}
                              >
                                <div className="w-12 h-12 rounded-md overflow-hidden flex-shrink-0 bg-slate-800">
                                  {isPerson ? (
                                    item.profile_path ? (
                                      <img
                                        src={`https://image.tmdb.org/t/p/w92${item.profile_path}`}
                                        alt={getItemTitle(item)}
                                        className="w-full h-full object-cover"
                                        loading="lazy"
                                      />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center">
                                        <Users className="h-6 w-6 text-slate-600" />
                                      </div>
                                    )
                                  ) : item.poster_path ? (
                                    <img
                                      src={`https://image.tmdb.org/t/p/w92${item.poster_path}`}
                                      alt={getItemTitle(item)}
                                      className="w-full h-full object-cover"
                                      loading="lazy"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center">
                                      {selectedType === "tv" ? (
                                        <Tv className="h-6 w-6 text-slate-600" />
                                      ) : (
                                        <Film className="h-6 w-6 text-slate-600" />
                                      )}
                                    </div>
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="text-white font-medium truncate">
                                    {getItemTitle(item)}
                                  </div>
                                  <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                                    {isPerson ? (
                                      <>
                                        <Users className="h-3 w-3" />
                                        <span>
                                          {item.known_for_department || "Actor"}
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        {selectedType === "tv" ||
                                        item.media_type === "tv" ? (
                                          <Tv className="h-3 w-3" />
                                        ) : (
                                          <Film className="h-3 w-3" />
                                        )}
                                        <span>
                                          {getItemYear(item) || "N/A"}
                                        </span>
                                        {item.vote_average > 0 && (
                                          <>
                                            <span>•</span>
                                            <span className="flex items-center gap-1">
                                              ⭐{" "}
                                              {item.vote_average.toFixed(1)}
                                            </span>
                                          </>
                                        )}
                                      </>
                                    )}
                                  </div>
                                </div>
                                {item.popularity && item.popularity > 100 && (
                                  <TrendingUp className="h-4 w-4 text-green-400 flex-shrink-0" />
                                )}
                              </button>
                            </li>
                          );
                        }
                      )}
                    </ul>
                  ) : (
                    <div className="p-4 text-center text-slate-400 text-sm">
                      No suggestions found
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Filter Buttons */}
        <div className="container mx-auto px-4 py-4">
          <div className="grid grid-cols-4 gap-2 p-1 bg-[#111111]/50 rounded-lg">
            {contentTypes.map((type) => {
              const Icon = type.icon;
              const isSelected = selectedType === type.value;
              return (
                <button
                  key={type.value}
                  onClick={() => {
                    setSelectedType(type.value);
                    setPage(1);
                    setShowAutocomplete(false);
                    inputRef.current?.focus();
                  }}
                  className={`flex flex-col items-center justify-center p-3 rounded-lg transition-all duration-200 gap-2 ${
                    isSelected
                      ? "bg-green-500/20 text-green-400 shadow-lg"
                      : "hover:bg-green-600/50 text-gray-400 hover:text-green-200"
                  }`}
                  aria-pressed={isSelected}
                >
                  <Icon className="h-5 w-5" />
                  <span className="text-xs font-medium">{type.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Results Section */}
        <div className="container mx-auto px-4 py-8">
          {!debouncedQuery ? (
            <div className="text-center py-20 text-gray-400 animate-fade-in">
              <div className="text-4xl mb-4">{typeSearch}</div>
              <p className="text-xl">{`Mulai mengetik untuk mencari ${selectedType}`}</p>
              <p className="text-sm mt-2 text-slate-500">
                Gunakan ↑↓ untuk navigasi, Enter untuk pilih, / untuk fokus
              </p>
            </div>
          ) : isLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {[...Array(10)].map((_, index) => (
                <MovieCardSkeleton key={index} />
              ))}
            </div>
          ) : isError ? (
            <div className="text-center py-20 text-red-400 animate-fade-in">
              <div className="text-4xl mb-4">⚠️</div>
              <p className="text-xl mb-4">Failed to load search results</p>
              <button
                onClick={() => window.location.reload()}
                className="px-6 py-2 bg-red-500/20 rounded-lg hover:bg-red-500/30 transition-colors"
              >
                Try Again
              </button>
            </div>
          ) : data?.results?.length === 0 ? (
            <div className="text-center py-20 text-slate-400 animate-fade-in">
              <div className="text-4xl mb-4">🔍</div>
              <p className="text-xl">
                Tidak ada hasil untuk &quot;{debouncedQuery}&quot;
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {allMovies.map((movie: Movie) => (
                <div key={movie.id} className="animate-fade-in">
                  {(selectedType === "multi" &&
                    movie.media_type === "person") ||
                  selectedType === "person" ? (
                    <CastsCard numberOrder={false} member={movie} />
                  ) : (
                    <MovieCard movie={movie} />
                  )}
                </div>
              ))}
            </div>
          )}

          {data?.total_pages > 1 && (
            <div className="flex justify-center items-center gap-2 mt-8">
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1 || isLoading}
                className="p-2 rounded-lg bg-slate-800 text-slate-400 hover:text-green-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Halaman sebelumnya"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              {paginationRange.map((pageNum) => (
                <button
                  key={pageNum}
                  onClick={() => handlePageChange(pageNum)}
                  disabled={isLoading}
                  className={`min-w-[2.5rem] h-10 rounded-lg transition-colors ${
                    pageNum === currentPage
                      ? "bg-green-500/20 text-green-400"
                      : "bg-slate-800 text-slate-400 hover:text-green-400"
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                  aria-current={pageNum === currentPage ? "page" : undefined}
                >
                  {pageNum}
                </button>
              ))}

              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages || isLoading}
                className="p-2 rounded-lg bg-slate-800 text-slate-400 hover:text-green-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Halaman berikutnya"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>
        <ScrollToTopButton />
      </div>
    </>
  );
};

export default memo(SearchResultsPage);
