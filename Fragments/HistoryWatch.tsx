"use client";

import { useEffect, useState, useRef, useMemo, memo, useCallback } from "react";
import { ImageWithFallback } from "@/components/common/ImageWithFallback";
import Link from "next/link";
import useIsMobile from "@/hook/useIsMobile";
import { getHistoryWatchUser } from "@/Service/fetchUser";
import { removeRecentlyWatched } from "@/Service/actionUser";
import { useAuth } from "@/context/AuthContext";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import {
  formatAuthHistoryItem,
  formatLocalHistoryItem,
  NormalizedHistoryItem,
} from "@/lib/function/formatHistory";

// --- COMPONENTS ---

const HistorySkeleton = () => (
  <div className="flex gap-4 md:gap-6">
    {[1, 2, 3, 4].map((i) => (
      <div key={i} className="relative flex-shrink-0 w-64 sm:w-72 md:w-80">
        <div className="aspect-video w-full rounded-xl bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 bg-[length:200%_100%] animate-shimmer overflow-hidden relative">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-gray-700/20 to-transparent animate-shimmer" />
        </div>
        <div className="mt-3 space-y-2">
          <div className="h-4 bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 bg-[length:200%_100%] animate-shimmer rounded w-3/4" />
          <div className="h-3 bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 bg-[length:200%_100%] animate-shimmer rounded w-1/2" />
        </div>
      </div>
    ))}
  </div>
);

const formatCurrentProgress = (watched: number) => {
  if (!watched || watched <= 0) return "Baru dimulai";
  const minutes = Math.floor(watched / 60);
  const seconds = Math.floor(watched % 60);
  if (minutes > 0) return `${minutes} : ${seconds.toString().padStart(2, "0")}`;
  return `00 : ${seconds.toString().padStart(2, "0")}`;
};

interface HistoryCardProps {
  media: NormalizedHistoryItem;
  onDelete: (id: string) => void;
  isAuthenticated: boolean;
}

const HistoryCardImpl = ({ media, onDelete, isAuthenticated }: HistoryCardProps) => {
  const isTVShow = media.type === "tv";
  const progressPercentage = media.progress.percentage;

  return (
    <div className="relative flex-shrink-0 snap-start group">
      <Link
        href={`/${media.type}/${media.id}/watch${
          isTVShow && media.season && media.episode
            ? `?season=${media.season}&episode=${media.episode}`
            : ""
        }`}
        className="block w-64 sm:w-72 md:w-80"
      >
        <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-gray-900 shadow-lg group-hover:shadow-2xl group-hover:shadow-amber-500/10 transition-all duration-300 ring-1 ring-white/10 group-hover:ring-amber-500/50">
          <ImageWithFallback
            src={
              media.backdrop_path
                ? `https://image.tmdb.org/t/p/w780${media.backdrop_path}`
                : ""
            }
            alt={media.title || "Untitled"}
            fill
            sizes="(max-width: 640px) 256px, (max-width: 768px) 288px, 320px"
            className="object-cover group-hover:scale-110 transition-transform duration-700 ease-in-out opacity-90 group-hover:opacity-100"
            loading="lazy"
            fallbackText="No Image"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-transparent to-transparent opacity-90" />

          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 scale-90 group-hover:scale-100">
            <div className="w-12 h-12 rounded-full bg-amber-500/90 flex items-center justify-center shadow-lg backdrop-blur-sm pl-1 border border-black/10">
              <svg
                className="w-5 h-5 text-black"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onDelete(
                isAuthenticated
                  ? media._id || ""
                  : (media.id ?? "").toString(),
              );
            }}
            className="absolute top-2 right-2 p-2 bg-black/40 hover:bg-red-500/80 rounded-full text-white/70 hover:text-white transition-all backdrop-blur-md opacity-0 group-hover:opacity-100 z-20"
            aria-label="Hapus dari riwayat"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>

          <div className="absolute bottom-0 left-0 right-0 p-3 flex flex-col justify-end z-10">
            <div className="flex justify-between items-end gap-3 mb-2">
              <div className="min-w-0 flex-1">
                <h3 className="text-sm md:text-base font-bold text-white drop-shadow-lg truncate group-hover:text-amber-400 transition-colors">
                  {media.title}
                </h3>
                <p className="text-[9px] text-gray-400 opacity-80">
                  {media.release_date
                    ? new Date(media.release_date).getFullYear()
                    : ""}
                </p>
              </div>

              {isTVShow && media.season && media.episode && (
                <div className="flex-shrink-0 mb-1">
                  <span className="text-[10px] text-white md:text-[11px] font-black uppercase tracking-wider bg-amber-500 text-black px-2 py-0.5 rounded shadow-[0_2px_4px_rgba(0,0,0,0.3)]">
                    S{media.season}E{media.episode}
                  </span>
                </div>
              )}
            </div>

            <div className="w-full h-1 bg-white/20 rounded-full overflow-hidden mb-1.5">
              <div
                className="bg-green-500 rounded-full h-full transition-[width] duration-300 shadow-[0_0_8px_rgba(34,197,94,0.6)]"
                style={{
                  width: `${progressPercentage}%`,
                  minWidth: progressPercentage > 0 ? "2px" : "0px",
                }}
              />
            </div>

            <div className="flex justify-between items-center text-[10px] font-medium text-gray-300">
              <span className="flex items-center gap-1">
                <span className="w-1 h-1 bg-green-500 rounded-full animate-pulse" />
                {formatCurrentProgress(media.progress.watched)}
              </span>
              <span className="text-white/80">{progressPercentage}%</span>
            </div>
          </div>
        </div>
      </Link>
    </div>
  );
};

const HistoryCard = memo(HistoryCardImpl);

const HistoryTontonan = () => {
  const isMobile = useIsMobile();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { isAuthenticated } = useAuth();
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  // --- LOCAL STORAGE LOGIC (GUEST) ---
  const [localHistory, setLocalHistory] = useState<any[]>([]);

  useEffect(() => {
    if (!isAuthenticated) {
      try {
        const localData = localStorage.getItem("watchHistory");
        if (localData) {
          const parsed = JSON.parse(localData);
          setLocalHistory(Object.values(parsed));
        } else {
          setLocalHistory([]);
        }
      } catch (error) {
        console.error("Error parsing local history:", error);
        setLocalHistory([]);
      }
    }
  }, [isAuthenticated]);

  // --- TANSTACK QUERY LOGIC (AUTHENTICATED) ---
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
  } = useInfiniteQuery({
    queryKey: ["watchHistory"],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      return await getHistoryWatchUser(pageParam);
    },
    getNextPageParam: (lastPage: any, allPages) => {
      const { hasMore } = lastPage?.pagination || {};
      if (hasMore) return allPages.length + 1;
      return undefined;
    },
    enabled: !!isAuthenticated,
    staleTime: 1000 * 60 * 5,
  });

  // --- INFINITE SCROLL OBSERVER (HORIZONTAL) ---
  useEffect(() => {
    if (!isAuthenticated) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      {
        root: scrollContainerRef.current,
        threshold: 0.5,
        rootMargin: "0px 200px 0px 0px",
      },
    );

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current);
    }

    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, isAuthenticated]);

  // --- DATA FORMATTING ---
  const finalDisplayData = useMemo<NormalizedHistoryItem[]>(() => {
    if (isAuthenticated && data) {
      return data.pages
        .flatMap((page: any) => page?.history || [])
        .map(formatAuthHistoryItem);
    }
    return localHistory
      .map(formatLocalHistoryItem)
      .sort((a, b) => b._sortTimestamp - a._sortTimestamp);
  }, [isAuthenticated, data, localHistory]);

  // --- HANDLERS ---
  const handleDelete = useCallback(
    async (mediaId: string) => {
      try {
        if (isAuthenticated) {
          await removeRecentlyWatched(mediaId);
          queryClient.invalidateQueries({ queryKey: ["watchHistory"] });
        } else {
          const localData = localStorage.getItem("watchHistory");
          if (localData) {
            const parsedData = JSON.parse(localData);
            delete parsedData[mediaId];
            localStorage.setItem("watchHistory", JSON.stringify(parsedData));
            setLocalHistory(Object.values(parsedData));
          }
        }
      } catch (error) {
        console.error("Gagal menghapus:", error);
      }
    },
    [isAuthenticated, queryClient],
  );

  const handleScroll = useCallback((direction: "left" | "right") => {
    const container = scrollContainerRef.current;
    if (container) {
      const scrollAmount = 800;
      container.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  }, []);

  // --- RENDER ---
  if (!isLoading && (!finalDisplayData || finalDisplayData.length === 0))
    return null;

  return (
    <div className="relative w-full py-8 group/section">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-end gap-3">
          <h2 className="text-2xl font-bold text-white tracking-wide">
            Lanjutkan Menonton
          </h2>
        </div>

        {!isMobile && finalDisplayData.length > 3 && (
          <div className="flex gap-2">
            <button
              onClick={() => handleScroll("left")}
              className="p-2 rounded-full bg-white/5 hover:bg-white/20 border border-white/10 transition-all text-white backdrop-blur-sm"
              aria-label="Scroll left"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
            </button>
            <button
              onClick={() => handleScroll("right")}
              className="p-2 rounded-full bg-white/5 hover:bg-white/20 border border-white/10 transition-all text-white backdrop-blur-sm"
              aria-label="Scroll right"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Container */}
      <div
        ref={scrollContainerRef}
        className="flex gap-4 md:gap-6 overflow-x-auto pb-8 pt-2 scrollbar-hide snap-x snap-mandatory"
        style={{ scrollPaddingLeft: "1rem" }}
      >
        {isLoading && isAuthenticated ? (
          <HistorySkeleton />
        ) : (
          <>
            {finalDisplayData.map((media) => (
              <HistoryCard
                key={media._uniqueId}
                media={media}
                onDelete={handleDelete}
                isAuthenticated={isAuthenticated}
              />
            ))}

            {isAuthenticated && hasNextPage && (
              <div
                ref={loadMoreRef}
                className="flex-shrink-0 w-12 flex items-center justify-center"
              >
                {isFetchingNextPage ? (
                  <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <div className="w-1 h-full" />
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default HistoryTontonan;
