"use client";

import { ImageWithFallback } from "./common/ImageWithFallback";
import { useEffect, useState, useCallback, memo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getTrending } from "@/Service/fetchMovie";
import { Movie } from "@/types/movie.";
import { ChevronLeft, ChevronRight, Info, Play, Star } from "lucide-react";
import Link from "next/link";
import useIsMobile from "@/hook/useIsMobile";

export const genres = {
  movie: [
    { id: 28, name: "Action" },
    { id: 12, name: "Adventure" },
    { id: 16, name: "Animation" },
    { id: 35, name: "Comedy" },
    { id: 80, name: "Crime" },
    { id: 99, name: "Documentary" },
    { id: 18, name: "Drama" },
    { id: 10751, name: "Family" },
    { id: 14, name: "Fantasy" },
    { id: 36, name: "History" },
    { id: 27, name: "Horror" },
    { id: 10402, name: "Music" },
    { id: 9648, name: "Mystery" },
    { id: 10749, name: "Romance" },
    { id: 878, name: "Science Fiction" },
    { id: 10770, name: "TV Movie" },
    { id: 53, name: "Thriller" },
    { id: 10752, name: "War" },
    { id: 37, name: "Western" },
  ],
  tv: [
    { id: 10759, name: "Action & Adventure" },
    { id: 16, name: "Animation" },
    { id: 35, name: "Comedy" },
    { id: 80, name: "Crime" },
    { id: 99, name: "Documentary" },
    { id: 18, name: "Drama" },
    { id: 10751, name: "Family" },
    { id: 10762, name: "Kids" },
    { id: 9648, name: "Mystery" },
    { id: 10763, name: "News" },
    { id: 10764, name: "Reality" },
    { id: 10765, name: "Sci-Fi & Fantasy" },
    { id: 10766, name: "Soap" },
    { id: 10767, name: "Talk" },
    { id: 10768, name: "War & Politics" },
    { id: 37, name: "Western" },
  ],
} as const;

const SLIDE_INTERVAL_MS = 8000;

const BannerSkeleton = () => {
  return (
    <div className="relative h-[100vh] w-full overflow-hidden bg-black">
      <div className="absolute inset-0 bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 animate-shimmer opacity-50" />
      <div className="relative h-[80vh] flex flex-col justify-end p-6 md:p-8 lg:p-12">
        <div className="max-w-2xl space-y-6">
          <div className="h-8 md:h-14 w-2/3 md:w-1/2 bg-gray-800/80 rounded-lg animate-pulse" />
          <div className="flex items-center gap-4">
            <div className="h-6 w-24 bg-gray-800/80 rounded-full animate-pulse" />
            <div className="h-6 w-12 bg-gray-800/80 rounded-full animate-pulse" />
            <div className="h-6 w-12 bg-gray-800/80 rounded-full animate-pulse" />
          </div>
          <div className="flex gap-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-6 w-16 bg-gray-800/80 rounded-full animate-pulse"
              />
            ))}
          </div>
          <div className="space-y-2 max-w-lg">
            <div className="h-4 w-full bg-gray-800/80 rounded animate-pulse" />
            <div className="h-4 w-5/6 bg-gray-800/80 rounded animate-pulse" />
            <div className="h-4 w-4/6 bg-gray-800/80 rounded animate-pulse" />
          </div>
          <div className="flex gap-4 pt-2">
            <div className="h-12 w-36 bg-gray-800/80 rounded-lg animate-pulse" />
            <div className="h-12 w-36 bg-gray-800/80 rounded-lg animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
};

export { BannerSkeleton };

function Banner({
  type,
  initialTrending,
}: {
  type: "movie" | "tv";
  initialTrending?: any;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [pauseAutoSlide, setPauseAutoSlide] = useState(false);
  const [touchStartX, setTouchStartX] = useState(0);
  const [touchEndX, setTouchEndX] = useState(0);
  const isMobile = useIsMobile();

  const { data, isLoading, isError } = useQuery({
    queryKey: ["trendingMovies", type],
    queryFn: () => getTrending(type, "week"),
    initialData: initialTrending,
    staleTime: 5 * 60 * 1000,
    retry: 2,
  });

  // Auto-slide
  useEffect(() => {
    if (isLoading || isError || pauseAutoSlide || !data?.results) return;
    const totalMovies = data.results.length;
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalMovies);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isLoading, isError, pauseAutoSlide, data?.results]);

  const handlePrev = useCallback(() => {
    if (!data?.results?.length) return;
    setActiveIndex((prev) => (prev === 0 ? data.results.length - 1 : prev - 1));
  }, [data?.results?.length]);

  const handleNext = useCallback(() => {
    if (!data?.results?.length) return;
    setActiveIndex((prev) => (prev === data.results.length - 1 ? 0 : prev + 1));
  }, [data?.results?.length]);

  // Preload next-active backdrop saat idle untuk transisi instant
  useEffect(() => {
    if (!data?.results?.length) return;
    const next = data.results[(activeIndex + 1) % data.results.length];
    const path = isMobile ? next?.poster_path : next?.backdrop_path;
    if (!path) return;

    const url = `https://image.tmdb.org/t/p/${
      isMobile ? "w780" : "w1920"
    }${path}`;

    const idle = (cb: () => void) => {
      const w = window as any;
      if (typeof w.requestIdleCallback === "function") {
        return w.requestIdleCallback(cb, { timeout: 2000 });
      }
      return setTimeout(cb, 800);
    };
    const cancel = (handle: any) => {
      const w = window as any;
      if (typeof w.cancelIdleCallback === "function") w.cancelIdleCallback(handle);
      else clearTimeout(handle);
    };

    const handle = idle(() => {
      const link = document.createElement("link");
      link.rel = "preload";
      link.as = "image";
      link.href = url;
      link.fetchPriority = "low";
      document.head.appendChild(link);
      // Cleanup setelah selesai resolve
      setTimeout(() => link.remove(), 6000);
    });

    return () => cancel(handle);
  }, [activeIndex, data?.results, isMobile]);

  if (isLoading) return <BannerSkeleton />;

  if (isError || !data?.results?.length) {
    return (
      <div className="h-[60vh] md:h-[80vh] flex flex-col items-center justify-center gap-4 bg-black text-red-400">
        <span className="text-4xl">⚠️</span>
        <p className="text-xl font-medium">Failed to load banner</p>
        <button
          onClick={() => window.location.reload()}
          className="px-6 py-2 bg-red-500/20 rounded-lg hover:bg-red-500/30 transition-colors"
        >
          Try Again
        </button>
      </div>
    );
  }

  const currentMovie = data.results[activeIndex];
  const movieGenres = currentMovie.genre_ids
    ?.map((id: any) => genres[type].find((g) => g.id === id)?.name)
    .filter(Boolean);

  const handleSlideClick = (index: number) => {
    setActiveIndex(index);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (!touchStartX) return;
    const diff = touchStartX - touchEndX;
    const swipeThreshold = 50;
    if (diff > swipeThreshold) handleNext();
    else if (diff < -swipeThreshold) handlePrev();
    setTouchStartX(0);
    setTouchEndX(0);
  };

  return (
    <div
      className="relative h-screen supports-[height:100svh]:h-[100svh] overflow-hidden"
      onMouseEnter={() => setPauseAutoSlide(true)}
      onMouseLeave={() => setPauseAutoSlide(false)}
    >
      {/* Progress Bar — CSS animation (no per-frame React state) */}
      <div className="absolute top-0 left-0 right-0 h-1 z-50 bg-black/50">
        <div
          key={activeIndex}
          className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] banner-progress"
          style={{
            animationDuration: `${SLIDE_INTERVAL_MS}ms`,
            animationPlayState: pauseAutoSlide ? "paused" : "running",
          }}
        />
      </div>

      {/* Background Image — CSS crossfade saat key berubah, no framer */}
      <div key={activeIndex} className="absolute inset-0 banner-fade-in">
        <ImageWithFallback
          src={
            (isMobile ? currentMovie.poster_path : currentMovie.backdrop_path)
              ? `https://image.tmdb.org/t/p/${
                  isMobile ? "w780" : "w1920"
                }${
                  isMobile
                    ? currentMovie.poster_path
                    : currentMovie.backdrop_path
                }`
              : ""
          }
          alt={
            currentMovie.title
              ? currentMovie.title
              : currentMovie.original_name || "Banner"
          }
          blurDataURL={
            currentMovie.backdrop_path
              ? `https://image.tmdb.org/t/p/w120${currentMovie.backdrop_path}`
              : undefined
          }
          placeholder={currentMovie.backdrop_path ? "blur" : "empty"}
          fill
          priority={activeIndex === 0}
          sizes="100vw"
          className="object-cover banner-zoom"
          fallbackText="Banner not available"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent" />
      </div>

      {/* Content */}
      <div className="relative h-[80vh] flex flex-col justify-end p-6 pb-52 md:pb-12 md:p-8 lg:p-12">
        <div
          key={`content-${activeIndex}`}
          className="max-w-2xl space-y-4 text-white banner-content-in"
        >
          <h1 className="text-xl md:text-5xl font-bold [text-shadow:_0_2px_8px_rgb(0_0_0_/_0.5)]">
            {currentMovie.title || currentMovie.name}
          </h1>

          <div className="flex items-center gap-4 text-sm md:text-base">
            <span className="bg-gradient-to-r from-green-600 to-green-400 px-3 py-1 rounded-full text-xs font-bold text-white shadow-lg shadow-green-500/20">
              Trending #{activeIndex + 1}
            </span>
            <div className="flex items-center gap-1 font-mono text-emerald-300">
              <Star className="w-4 h-4 text-yellow-400 fill-current" />
              <span>{currentMovie.vote_average?.toFixed(1)}</span>
            </div>
            <span>•</span>
            <span>
              {currentMovie.release_date || currentMovie.first_air_date
                ? new Date(
                    currentMovie.release_date || currentMovie.first_air_date
                  ).getFullYear()
                : "-"}
            </span>
            <span>•</span>
            <span>{currentMovie.original_language?.toUpperCase()}</span>
          </div>

          {movieGenres && movieGenres.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              {movieGenres.slice(0, 3).map((genre: any) => (
                <span
                  key={genre}
                  className="glass-chip px-3 py-1 text-xs rounded-full text-white"
                >
                  {genre}
                </span>
              ))}
            </div>
          )}

          <p className="line-clamp-3 text-sm md:text-base text-slate-200">
            {currentMovie.overview}
          </p>

          <div className="flex gap-4">
            <Link href={`/${type}/${currentMovie.id}/watch`}>
              <button
                type="button"
                className="flex items-center gap-2 px-6 py-2 bg-white/90 text-slate-900 rounded-lg font-semibold hover:bg-white hover:scale-105 active:scale-95 transition-transform cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                Watch Now
              </button>
            </Link>
            <Link href={`/${type}/${currentMovie.id}`}>
              <button
                type="button"
                className="liquid-glass-button flex items-center gap-2 px-6 py-2 rounded-lg text-white font-semibold hover:scale-105 active:scale-95 transition-transform cursor-pointer"
              >
                <Info className="w-5 h-5" />
                More Info
              </button>
            </Link>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="lg:h-[38rem] md:h-[32rem] sm:h-[28rem] h-[26rem] absolute inset-0 flex items-center justify-between p-4">
        <button
          onClick={handlePrev}
          className="liquid-glass-button p-2 rounded-full hover:scale-110 transition-transform"
          aria-label="Previous"
        >
          <ChevronLeft className="w-6 h-6 text-white" />
        </button>
        <button
          onClick={handleNext}
          className="liquid-glass-button p-2 rounded-full hover:scale-110 transition-transform"
          aria-label="Next"
        >
          <ChevronRight className="w-6 h-6 text-white" />
        </button>
      </div>

      {/* Slide Indicators */}
      <div
        className="absolute bottom-5 inset-x-0 h-32 z-50"
        onTouchStart={handleTouchStart}
        onTouchMove={(e) => setTouchEndX(e.touches[0].clientX)}
        onTouchEnd={handleTouchEnd}
      >
        <div className="relative max-w-4xl mx-auto">
          <div className="liquid-glass absolute left-1/2 -translate-x-1/2 w-28 h-28 rounded-xl z-10 shadow-xl shadow-black/50" />
          <div
            style={{ touchAction: "pan-y" }}
            className="flex items-center justify-center gap-4 h-32"
          >
            {data.results.map((movie: Movie, index: number) => {
              // Posisi melingkar (wrap-around): saat active di ujung awal,
              // sisi kiri diisi index terakhir; saat active di ujung akhir,
              // sisi kanan diisi index awal.
              let position = index - activeIndex;
              if (position > data.results.length / 2) {
                position -= data.results.length;
              } else if (position < -data.results.length / 2) {
                position += data.results.length;
              }

              const isActive = position === 0;
              const isAfter = position > 0;
              const isBefore = position < 0;
              const visible = Math.abs(position) <= 3;
              if (!visible) return null;

              return (
                <button
                  key={movie.id}
                  onClick={() => handleSlideClick(index)}
                  style={{
                    position: "absolute",
                    left: "50%",
                    transform: `translateX(calc(-50% + ${position * 185}px)) scale(${
                      isActive ? 1.5 : 1
                    })`,
                    paddingLeft: isAfter
                      ? isMobile
                        ? "14vw"
                        : "4vw"
                      : undefined,
                    paddingRight: isBefore
                      ? isMobile
                        ? "14vw"
                        : "4vw"
                      : undefined,
                    zIndex: isActive ? 20 : 10,
                    transition: "transform 0.35s cubic-bezier(0.33, 1, 0.68, 1)",
                  }}
                  className="cursor-pointer p-0 border-0 bg-transparent"
                  aria-label={`Slide ${index + 1}`}
                >
                  <div className="relative w-40 h-24 overflow-hidden rounded-md">
                    <ImageWithFallback
                      src={
                        movie.backdrop_path
                          ? `https://image.tmdb.org/t/p/w780${movie.backdrop_path}`
                          : ""
                      }
                      alt={movie.title ?? movie.name ?? ""}
                      fill
                      className="object-cover"
                      loading="lazy"
                      sizes="160px"
                      fallbackText="No Image"
                    />
                    {isActive && (
                      <div className="absolute inset-0 bg-red-500/10 rounded-md" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(Banner);
