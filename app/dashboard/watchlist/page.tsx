"use client";

import { useUserProfile } from "@/hook/useUserProfile";
import Link from "next/link";
import { motion } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import { Star, Play, Calendar, Search, Shuffle } from "lucide-react";
import { ImageWithFallback } from "@/components/common/ImageWithFallback";
import { useWatchlistStore } from "@/store/useWatchListStore";
import { AddToWatchListButton } from "@/components/AddWatchListButton";
import { Metadata } from "@/app/Metadata";
import { useMemo, useState } from "react";
import {
  getWatchlistMeta,
  saveWatchlistMeta,
  PersonalWatchStatus,
} from "@/lib/personalization";

export default function Page() {
  const {
    data: watchlist,
    isLoading,
    error,
  } = useUserProfile({
    queryType: "watchlist",
  });
  const { removeFromWatchlist } = useWatchlistStore();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [metaVersion, setMetaVersion] = useState(0);

  const enrichedWatchlist = useMemo(() => {
    return (watchlist || []).map((item: any) => ({
      ...item,
      personalMeta: getWatchlistMeta(item.movieId || item._id),
    }));
  }, [watchlist, metaVersion]);

  const categories = useMemo(() => {
    return Array.from(
      new Set(enrichedWatchlist.map((item: any) => item.personalMeta.category))
    );
  }, [enrichedWatchlist]);

  const filteredWatchlist = useMemo(() => {
    return enrichedWatchlist.filter((item: any) => {
      const matchesSearch = item.title?.toLowerCase().includes(search.toLowerCase());
      const matchesType = typeFilter === "all" || item.type === typeFilter;
      const matchesStatus =
        statusFilter === "all" || item.personalMeta.status === statusFilter;
      const matchesCategory =
        categoryFilter === "all" || item.personalMeta.category === categoryFilter;
      return matchesSearch && matchesType && matchesStatus && matchesCategory;
    });
  }, [enrichedWatchlist, search, typeFilter, statusFilter, categoryFilter]);

  const randomItem = filteredWatchlist[Math.floor(Math.random() * filteredWatchlist.length)];

  if (error)
    return <div className="text-red-500 px-4">Error loading watchlist</div>;

  return (
    <>
      <Metadata
        seoTitle="Watchlist - Dashboard"
        seoDescription="Watchlist Histori Tontonan"
        seoKeywords="Watchlist, histori, tontonan"
      />

      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-6">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 rounded-3xl border border-white/10 bg-gradient-to-br from-green-500/10 to-zinc-950 p-4 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold">
                My Watchlist
              </h1>
              <p className="mt-2 text-sm text-gray-400">
                Kelola kategori, status, dan catatan pribadi untuk daftar tontonan.
              </p>
            </div>
            <Link
              href={randomItem ? `/${randomItem.type}/${randomItem.movieId}/watch` : "/dashboard/watchlist"}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-500"
            >
              <Shuffle className="h-4 w-4" /> Random Pick
            </Link>
          </div>

          <div className="grid gap-3 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
            <label className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari judul..."
                className="w-full rounded-xl border border-white/10 bg-black/30 py-2.5 pl-10 pr-3 text-sm text-white outline-none focus:border-green-500"
              />
            </label>
            <FilterSelect value={typeFilter} onChange={setTypeFilter} options={["all", "movie", "tv"]} />
            <FilterSelect value={statusFilter} onChange={setStatusFilter} options={["all", "Belum Ditonton", "Sedang Ditonton", "Selesai", "Drop"]} />
            <FilterSelect value={categoryFilter} onChange={setCategoryFilter} options={["all", ...categories]} />
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 sm:gap-4">
            {[...Array(10)].map((_, i) => (
              <Skeleton
                key={i}
                className="aspect-[2/3] w-full rounded-lg sm:rounded-xl"
              />
            ))}
          </div>
        ) : filteredWatchlist?.length > 0 ? (
          <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 sm:gap-4">
            {filteredWatchlist?.map((movie: any) => (
              <MovieCard
                key={movie._id}
                movie={movie}
                onMetaChange={() => setMetaVersion((version) => version + 1)}
                onClickRemove={() => removeFromWatchlist(movie._id)}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 sm:py-20 text-center px-4">
            <div className="mb-4 p-4 bg-gray-800 rounded-full">
              <Calendar className="h-12 w-12 sm:h-16 sm:w-16 text-gray-400" />
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold text-gray-300 mb-2">
              Your Watchlist is Empty
            </h2>
            <p className="text-gray-400 text-sm sm:text-base max-w-md">
              Start adding movies to watch later by clicking the "+ Watchlist"
              button on any movie page.
            </p>
          </div>
        )}
      </div>
    </>
  );
}

const MovieCard = ({
  movie,
  onClickRemove,
  onMetaChange,
}: {
  movie: any;
  onClickRemove: () => void;
  onMetaChange: () => void;
}) => {
  const [note, setNote] = useState(movie.personalMeta.note || "");
  const updateMeta = (next: any) => {
    saveWatchlistMeta(movie.movieId || movie._id, next);
    onMetaChange();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="group relative w-full rounded-lg sm:rounded-xl bg-gray-900 shadow-lg hover:shadow-xl transition-shadow"
    >
      {/* Image Container */}
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg sm:rounded-xl">
        <ImageWithFallback
          src={`https://image.tmdb.org/t/p/w780${movie.poster}`}
          alt={movie.title}
          fill
          className="object-cover object-center transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
          fallbackText="No Poster"
        />

        {/* Top Bar */}
        <div className="absolute top-0 left-0 right-0 p-2 sm:p-3 flex justify-between items-start bg-gradient-to-b from-black/60 to-transparent">
          {/* Rating Badge */}
          <div className="flex items-center bg-black/80 px-2 py-1 sm:px-3 sm:py-1 rounded-full backdrop-blur-sm">
            <Star className="h-3 w-3 sm:h-4 sm:w-4 text-amber-400 mr-1" />
            <span className="text-xs sm:text-sm font-medium text-white">
              {Number(movie.vote_average).toFixed(1)}
            </span>
          </div>

          {/* Remove Button */}
          <AddToWatchListButton item={movie} />
        </div>

        {/* Bottom Gradient */}
        <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-[#333333] via-50% via-[#333333]/20 to-transparent" />

        {/* Content */}
        <div className="absolute bottom-0 left-0 right-0 p-3 sm:p-4 space-y-2 sm:space-y-3">
          <h3 className="text-sm sm:text-base md:text-lg font-semibold text-white line-clamp-2 leading-tight">
            {movie.title}
          </h3>

          <div className="flex items-center text-gray-300 text-xs sm:text-sm">
            <Calendar className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
            {new Date(movie.release_date).getFullYear()}
            <span className="mx-1 sm:mx-2">•</span>
            <span className="truncate">
              {movie.genres?.map((g: any) => g.name).join(", ")}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-row gap-2">
            <Link
              href={`/${movie.type}/${movie.movieId}`}
              className="py-2 px-3 sm:py-2 sm:px-4 text-center bg-white/10 hover:bg-white/20 rounded-lg backdrop-blur-sm transition-colors text-xs sm:text-sm font-medium text-white"
            >
              View Details
            </Link>
            <Link
              href={`/${movie.type}/${movie.movieId}/watch`}
              className="p-2 sm:p-2.5 bg-green-500/85 hover:bg-green-600 rounded-lg transition-colors flex items-center justify-center"
            >
              <Play className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
            </Link>
          </div>
        </div>
      </div>
      <div className="space-y-2 rounded-b-xl border-x border-b border-white/10 bg-zinc-950 p-3">
        <div className="grid grid-cols-1 gap-2">
          <select
            value={movie.personalMeta.status}
            onChange={(event) => updateMeta({ status: event.target.value as PersonalWatchStatus })}
            className="rounded-lg border border-white/10 bg-zinc-900 px-2 py-2 text-xs text-white outline-none focus:border-green-500"
          >
            {(["Belum Ditonton", "Sedang Ditonton", "Selesai", "Drop"] as PersonalWatchStatus[]).map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
          <input
            value={movie.personalMeta.category}
            onChange={(event) => updateMeta({ category: event.target.value || "Nanti Ditonton" })}
            className="rounded-lg border border-white/10 bg-zinc-900 px-2 py-2 text-xs text-white outline-none focus:border-green-500"
            placeholder="Kategori"
          />
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            onBlur={() => updateMeta({ note })}
            rows={2}
            className="resize-none rounded-lg border border-white/10 bg-zinc-900 px-2 py-2 text-xs text-white outline-none focus:border-green-500"
            placeholder="Catatan pribadi..."
          />
        </div>
      </div>
    </motion.div>
  );
};

const FilterSelect = ({ value, onChange, options }: any) => (
  <select
    value={value}
    onChange={(event) => onChange(event.target.value)}
    className="rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm capitalize text-white outline-none focus:border-green-500"
  >
    {options.map((option: string) => (
      <option key={option} value={option}>
        {option === "all" ? "Semua" : option}
      </option>
    ))}
  </select>
);
