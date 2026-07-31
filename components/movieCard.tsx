"use client";

import { Movie } from "@/types/movie.";
import { motion, AnimatePresence } from "framer-motion";
import { ImageWithFallback } from "./common/ImageWithFallback";
import Link from "next/link";
import { Rating } from "./common/Rating";
import { memo, useState } from "react";
import { Play, Users } from "lucide-react";
import useIsMobile from "@/hook/useIsMobile";
import { useRouter } from "next/navigation";
import { useWatchProgressMap } from "@/hook/useWatchProgressMap";

// Hoist constants ke module-level — tidak di-recreate per render
const GENRE_MAP: Readonly<Record<number, string>> = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Sci-Fi",
  10770: "TV Movie",
  53: "Thriller",
  10752: "War",
  37: "Western",
  // TV Genres
  10759: "Action & Adventure",
  10762: "Kids",
  10763: "News",
  10764: "Reality",
  10765: "Sci-Fi & Fantasy",
  10766: "Soap",
  10767: "Talk",
  10768: "War & Politics",
};

const ONE_DAY_MS = 1000 * 3600 * 24;

const computeBadge = (releaseDate?: string): "Baru" | "Upcoming" | null => {
  if (!releaseDate) return null;
  const diffDays = Math.ceil(
    (Date.now() - new Date(releaseDate).getTime()) / ONE_DAY_MS,
  );
  if (diffDays >= 0 && diffDays <= 30) return "Baru";
  if (diffDays < 0) return "Upcoming";
  return null;
};

const MovieCard = ({ movie, className }: { movie: Movie; className?: string }) => {
  const isMobile = useIsMobile();
  const [isHovered, setIsHovered] = useState(false);
  const router = useRouter();
  const progressMap = useWatchProgressMap();

  const currentType =
    movie.media_type || (movie.first_air_date || movie.name ? "tv" : "movie");

  const releaseDate = movie.release_date || movie.first_air_date;
  const badge = computeBadge(releaseDate);
  const year = movie.release_date
    ? movie.release_date.split("-")[0]
    : movie.first_air_date?.split("-")[0] || "TBA";

  // Maks 2 genre untuk hover detail
  const displayGenres = movie.genre_ids?.slice(0, 2) || [];

  // Continue Watching progress (jika ada)
  const watchProgress = progressMap.get(movie.id) ?? 0;
  const showProgress = watchProgress > 1 && watchProgress < 95;

  return (
    <div
      className={`relative w-[150px] sm:w-[180px] md:w-[230px] aspect-[2/3] flex-shrink-0 transition-transform duration-200 ${
        !isMobile && isHovered ? "scale-105 z-50" : ""
      } ${className || ""}`}
      onMouseEnter={!isMobile ? () => setIsHovered(true) : undefined}
      onMouseLeave={!isMobile ? () => setIsHovered(false) : undefined}
    >
      <Link
        href={`/${currentType}/${movie.id}`}
        className="block h-full w-full"
        prefetch={false}
      >
        <div className="relative h-full w-full rounded-xl overflow-hidden bg-zinc-900 shadow-lg">
          <ImageWithFallback
            src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
            alt={movie.title || movie.name || ""}
            fill
            sizes="(max-width: 640px) 150px, (max-width: 768px) 180px, 230px"
            className="object-cover transition-transform duration-300"
            loading="lazy"
            fallbackText="No Poster"
          />

          {/* Badge */}
          {badge && (
            <div
              className={`absolute top-2 left-2 z-10 px-3 py-1 text-[10px] md:text-sm font-bold text-white rounded-full shadow-lg backdrop-blur-sm ${
                badge === "Baru" ? "bg-green-500/90" : "bg-purple-500/90"
              }`}
            >
              {badge}
            </div>
          )}

          {/* Info Normal */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/20 to-transparent" />

          <div className="absolute bottom-0 left-0 right-0 p-3 space-y-2">
            <h3 className="text-white text-sm md:text-lg font-bold line-clamp-2 leading-tight">
              {movie.title || movie.name}
            </h3>

            <div className="flex items-center gap-3">
              <Rating value={movie.vote_average} />
            </div>

            {/* Continue Watching progress bar */}
            {showProgress && (
              <div className="pt-1">
                <div className="h-1 bg-white/20 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-green-500 rounded-full transition-[width] duration-300 shadow-[0_0_6px_rgba(34,197,94,0.6)]"
                    style={{ width: `${Math.round(watchProgress)}%` }}
                  />
                </div>
                <p className="mt-1 text-[10px] text-green-400 font-medium">
                  Lanjutkan {Math.round(watchProgress)}%
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Detail Hover — hanya render saat hovered di desktop */}
        <AnimatePresence>
          {isHovered && !isMobile && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="absolute inset-0 z-50 bg-zinc-900 rounded-xl shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Preview Image */}
              <div className="relative h-32 w-full">
                <ImageWithFallback
                  src={`https://image.tmdb.org/t/p/w500${
                    movie.backdrop_path || movie.poster_path
                  }`}
                  alt="preview"
                  fill
                  sizes="230px"
                  className="object-cover"
                  loading="lazy"
                  fallbackText="No Preview"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-zinc-900" />

                {/* Play Button */}
                <div className="absolute bottom-3 left-3">
                  <button
                    type="button"
                    className="bg-white/90 hover:bg-white rounded-full p-2 transition-colors cursor-pointer shadow-lg"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      router.push(`/${currentType}/${movie.id}/watch`);
                    }}
                    aria-label={`Watch ${movie.title || movie.name}`}
                  >
                    <Play
                      size={14}
                      fill="black"
                      className="text-black ml-0.5"
                    />
                  </button>
                </div>

                {badge && (
                  <div
                    className={`absolute top-2 right-2 px-2 py-1 text-[10px] font-bold text-white rounded-full ${
                      badge === "Baru" ? "bg-green-500" : "bg-purple-500"
                    }`}
                  >
                    {badge}
                  </div>
                )}
              </div>

              {/* Content */}
              <div className="p-3 flex flex-col gap-3 flex-1">
                <div>
                  <h4 className="text-white text-lg font-bold line-clamp-2 mb-1 leading-tight">
                    {movie.title || movie.name}
                  </h4>

                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-green-400 font-semibold">{year}</span>

                    {displayGenres.length > 0 && (
                      <>
                        <span className="text-gray-500">•</span>
                        <div className="flex items-center gap-1 flex-wrap">
                          {displayGenres.map((genreId) => (
                            <span
                              key={genreId}
                              className="px-2 py-0.5 bg-white/10 text-gray-300 rounded-full text-[11px]"
                            >
                              {GENRE_MAP[genreId] || "Unknown"}
                            </span>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Rating & Reviews */}
                <div className="flex items-center justify-between py-2 border-y border-white/10">
                  <div className="flex items-center gap-2">
                    <Rating value={movie.vote_average} />
                  </div>

                  <div className="flex items-center gap-1 text-gray-400">
                    <Users size={12} />
                    <span className="text-[12px]">
                      {movie.vote_count?.toLocaleString()}
                    </span>
                  </div>
                </div>

                <p className="text-[13px] text-gray-400 line-clamp-3 leading-relaxed">
                  {movie.overview || "Tidak ada deskripsi untuk film ini."}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Link>
    </div>
  );
};

export default memo(MovieCard);
