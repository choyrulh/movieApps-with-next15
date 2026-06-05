"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useRef, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { getDetailMovie } from "@/Service/fetchMovie";
import { Monitor, Expand, Shrink, Calendar, Star, NotebookPen, RotateCcw } from "lucide-react";
import { addRecentlyWatched, getVideoProgress } from "@/Service/fetchUser";
import { useAuth } from "@/context/AuthContext";
import { Metadata } from "@/app/Metadata";
import { throttle } from "@/lib/function/throttle";
import Image from "next/image";
import Link from "next/link";
import { getPersonalReview, savePersonalReview } from "@/lib/personalization";

const VISUAL_UPDATE_MS = 60_000; // refresh badge progress tiap 60 detik
const SAVE_INTERVAL_MS = 60_000; // simpan progress tiap 60 detik
const MIN_DIFF_TO_SAVE = 2; // detik

function Watch() {
  const { isAuthenticated, user } = useAuth();
  const pathname = usePathname();
  const id = pathname.split("/")[2];

  // State UI
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [selectedServer, setSelectedServer] = useState("Media 1");
  const [showServerDropdown, setShowServerDropdown] = useState(false);
  const [isCastExpanded, setIsCastExpanded] = useState(false);
  const [personalReview, setPersonalReview] = useState({
    rating: 0,
    note: "",
    collection: "",
    rewatch: false,
    updatedAt: "",
  });

  // Display-only progress (throttled, untuk badge UI)
  const [displayProgress, setDisplayProgress] = useState({
    watched: 0,
    duration: 0,
    percentage: 0,
  });

  // Resume time untuk URL iframe (set sekali per movie, tidak berubah saat nonton)
  const [resumeTime, setResumeTime] = useState(0);

  // Real-time progress disimpan di ref agar tidak trigger re-render
  const videoProgressRef = useRef({ watched: 0, duration: 0, percentage: 0 });
  const lastSavedRef = useRef({ watched: 0, duration: 0 });
  const movieRef = useRef<any>(null);

  // Query Data Movie
  const { data: movie, isError } = useQuery<any>({
    queryKey: ["movie", id],
    queryFn: () =>
      getDetailMovie(id as unknown as number, {
        append_to_response: "credits",
      }),
    staleTime: 5 * 60 * 1000,
    retry: 2,
    enabled: !!id,
  });

  useEffect(() => {
    movieRef.current = movie;
  }, [movie]);

  // Load Saved Server Preference
  useEffect(() => {
    const savedServer = localStorage.getItem("selectedVideoServer");
    if (savedServer) setSelectedServer(savedServer);
  }, []);

  useEffect(() => {
    if (!id) return;
    setPersonalReview(getPersonalReview("movie", id));
  }, [id]);

  const preferences = user?.data?.preferences;
  const shouldAutoplay = preferences?.autoplay ?? true;

  // ==========================================
  // 0. FETCH INITIAL PROGRESS (RESUME LOGIC)
  // ==========================================
  useEffect(() => {
    if (!id) return;

    let cancelled = false;
    const loadProgress = async () => {
      // Reset
      setDisplayProgress({ watched: 0, duration: 0, percentage: 0 });
      setResumeTime(0);
      videoProgressRef.current = { watched: 0, duration: 0, percentage: 0 };
      lastSavedRef.current = { watched: 0, duration: 0 };

      try {
        const data = await getVideoProgress({ type: "movie", id });
        if (cancelled || !data || !data.watched || data.watched <= 0) return;

        const initial = {
          watched: data.watched,
          duration: data.duration || 0,
          percentage:
            data.percentage ||
            (data.duration ? (data.watched / data.duration) * 100 : 0),
        };

        setResumeTime(Math.floor(data.watched));
        setDisplayProgress(initial);
        videoProgressRef.current = initial;
        lastSavedRef.current = {
          watched: initial.watched,
          duration: initial.duration,
        };
      } catch (error) {
        console.error("Error loading progress:", error);
      }
    };

    loadProgress();
    return () => {
      cancelled = true;
    };
  }, [id, isAuthenticated]);

  // ==========================================
  // 1. SAVE PROGRESS FUNCTION
  // ==========================================
  const saveProgress = useCallback(async () => {
    const current = videoProgressRef.current;
    const movie = movieRef.current;
    if (!movie) return;
    if (current.duration === 0 || current.watched === 0) return;

    const historyItem = {
      type: "movie" as const,
      contentId: Number(movie.id),
      title: movie.title,
      poster: movie.poster_path,
      backdrop_path: movie.backdrop_path,
      totalDuration: current.duration,
      durationWatched: current.watched,
      progressPercentage: current.percentage,
      genres: movie.genres?.map((g: any) => g.name) || [],
    };

    try {
      await addRecentlyWatched(historyItem);
      lastSavedRef.current = {
        watched: current.watched,
        duration: current.duration,
      };
    } catch (error) {
      console.error("Failed to save progress:", error);
    }
  }, []);

  // ==========================================
  // 2. INTERVAL SAVE + VISUAL UPDATE (ONE HEARTBEAT)
  // ==========================================
  useEffect(() => {
    if (!movie) return;

    const interval = setInterval(() => {
      const current = videoProgressRef.current;
      setDisplayProgress((prev) =>
        prev.watched === current.watched && prev.duration === current.duration
          ? prev
          : { ...current }
      );
      const diff = Math.abs(current.watched - lastSavedRef.current.watched);
      if (diff > MIN_DIFF_TO_SAVE) {
        saveProgress();
      }
    }, SAVE_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [movie, saveProgress]);

  // ==========================================
  // 3. UNIFIED EVENT LISTENER (THROTTLED)
  // ==========================================
  useEffect(() => {
    // Throttled visual updater (tetap respect VISUAL_UPDATE_MS antara updates dari event)
    const updateVisualThrottled = throttle((next: typeof videoProgressRef.current) => {
      setDisplayProgress(next);
    }, VISUAL_UPDATE_MS);

    const updateState = (watched: number, duration: number) => {
      if (!duration || duration <= 0) return;
      const next = {
        watched,
        duration,
        percentage: (watched / duration) * 100,
      };
      videoProgressRef.current = next;
      updateVisualThrottled(next);
    };

    const handleMessage = (event: MessageEvent) => {
      if (
        selectedServer === "Media 1" &&
        event.origin === "https://vidlink.pro"
      ) {
        if (event.data?.type === "MEDIA_DATA") {
          const mediaData = event.data.data;
          if (mediaData && mediaData[id]?.progress) {
            const { watched, duration } = mediaData[id].progress;
            updateState(watched, duration);
          }
        }
      }

      if (
        (selectedServer === "Media 2" || selectedServer === "Media 3") &&
        event.origin === "https://vidsrc.cc"
      ) {
        if (event.data?.type === "PLAYER_EVENT") {
          const data = event.data.data;
          if (String(data.tmdbId) === id && data.mediaType === "movie") {
            if (data.event === "time" || data.event === "pause") {
              updateState(data.currentTime, data.duration);
            }
          }
        }
      }

      if (
        (selectedServer === "Media 4" || selectedServer === "Media 6") &&
        event.origin.includes("videasy.net")
      ) {
        try {
          const rawData =
            typeof event.data === "string"
              ? JSON.parse(event.data)
              : event.data;
          if (String(rawData?.id) === id) {
            const watched = parseFloat(rawData.progress || 0);
            const duration = parseFloat(rawData.duration || 0);
            updateState(watched, duration);
          }
        } catch (e) {
          // ignore
        }
      }
    };

    window.addEventListener("message", handleMessage);

    // Save when user navigates away or closes the tab
    const handleBeforeUnload = () => {
      const current = videoProgressRef.current;
      if (current.watched > 0) {
        // fire and forget; sendBeacon could be used but addRecentlyWatched
        // already handles localStorage synchronously for guests
        saveProgress();
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("message", handleMessage);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      updateVisualThrottled.cancel();
      if (videoProgressRef.current.watched > 0) {
        saveProgress();
      }
    };
  }, [id, selectedServer, saveProgress]);

  // ==========================================
  // KEYBOARD SHORTCUTS
  // ==========================================
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      // Abaikan jika user mengetik di input/textarea
      const target = e.target as HTMLElement;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable
      ) {
        return;
      }

      switch (e.key.toLowerCase()) {
        case "f":
          e.preventDefault();
          setIsFullScreen((v) => !v);
          break;
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  // ==========================================
  // HELPER: Get URL
  // ==========================================
  const getVideoUrl = () => {
    const progressPlay = resumeTime;

    switch (selectedServer) {
      case "Media 1":
        return `https://vidlink.pro/movie/${id}?startAt=${progressPlay}`;
      case "Media 2":
        return `https://vidsrc.cc/v2/embed/movie/${id}?autoPlay=${shouldAutoplay}&startAt=${progressPlay}`;
      case "Media 3":
        return `https://vidsrc.cc/v3/embed/movie/${id}?autoPlay=${shouldAutoplay}&startAt=${progressPlay}`;
      case "Media 4":
        return `https://player.videasy.net/movie/${id}?progress=${progressPlay}`;
      case "Media 5":
        return `https://vidsrc.to/embed/movie/${id}`;
      case "Media 6":
        return `https://player.videasy.net/movie/${id}?progress=${progressPlay}`;
      default:
        return `https://vidlink.pro/movie/${id}?startAt=${progressPlay}`;
    }
  };

  if (isError) {
    return (
      <div className="text-white p-10 text-center">
        Error loading movie data
      </div>
    );
  }

  return (
    <>
      <Metadata
        seoTitle={`${movie?.title} - Watch SlashVerse`}
        seoDescription={movie?.overview}
        seoKeywords={movie?.genres?.map((genre: any) => genre.name).join(", ")}
      />

      <div className="min-h-screen text-white pb-20">
        <main
          className={`mx-auto transition-all duration-300 ${
            isFullScreen ? "max-w-full" : "max-w-7xl px-4"
          }`}
        >
          {/* Header Section */}
          {!isFullScreen && movie && (
            <div className="max-w-7xl mx-auto px-4 pt-8">
              <div className="flex flex-col lg:flex-row gap-8 mb-8">
                {/* Movie Poster */}
                <div className="w-full lg:w-72 flex-shrink-0">
                  <Image
                    src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                    alt={movie.title ?? "Movie Poster"}
                    width={500}
                    height={750}
                    className="rounded-xl shadow-xl hover:shadow-2xl transition-shadow duration-300"
                  />
                </div>

                {/* Movie Info */}
                <div className="flex-1 space-y-4">
                  <Link href={`/movie/${id}`}>
                    <h1 className="text-4xl font-bold text-gradient bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
                      {movie.title}
                    </h1>
                  </Link>

                  <div className="flex flex-wrap gap-4 text-sm">
                    <div className="badge badge-info">
                      ⭐ {movie.vote_average?.toFixed(1)} / 10
                    </div>
                    {movie.genres?.map((genre: any) => (
                      <div key={genre.id} className="badge badge-outline">
                        {genre.name}
                      </div>
                    ))}
                    {movie.runtime && (
                      <div className="badge badge-ghost">
                        🕒 {Math.floor(movie.runtime / 60)}h{" "}
                        {movie.runtime % 60}m
                      </div>
                    )}
                    {/* Progress Indicator (throttled) */}
                    {displayProgress.percentage > 0 && (
                      <div className="badge badge-ghost text-green-400 font-bold">
                        Resume: {Math.round(displayProgress.percentage)}%
                      </div>
                    )}
                  </div>

                  <p className="text-gray-300 leading-relaxed">
                    {movie.overview}
                  </p>

                  <div className="flex items-center gap-2 text-sm text-gray-400">
                    <Calendar className="w-4 h-4" />
                    {new Date(movie.release_date).toLocaleDateString()}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Video Player Section */}
          <div
            className={`relative group ${
              isFullScreen ? "h-screen" : "aspect-video"
            } shadow-2xl`}
          >
            <div className="absolute inset-0 bg-black rounded-xl overflow-hidden">
              <iframe
                src={getVideoUrl()}
                className="w-full h-full"
                allowFullScreen
                frameBorder="0"
                scrolling="no"
              />
            </div>

            {/* Floating Controls */}
            <div className="absolute top-4 right-4 flex gap-3 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity pointer-events-auto md:pointer-events-none md:group-hover:pointer-events-auto z-50">
              <button
                onClick={() => setIsFullScreen(!isFullScreen)}
                className="hidden md:block p-2 bg-[#151515]/80 rounded-lg hover:bg-[#151515] transition-colors"
              >
                {isFullScreen ? (
                  <Shrink className="w-5 h-5 text-white" />
                ) : (
                  <Expand className="w-5 h-5 text-white" />
                )}
              </button>

              <div className="relative">
                <button
                  onClick={() => setShowServerDropdown(!showServerDropdown)}
                  className="p-2 bg-[#151515]/80 rounded-lg hover:bg-[#151515] transition-colors flex items-center gap-2"
                >
                  <Monitor className="w-5 h-5" />
                  <span className="text-sm font-medium">{selectedServer}</span>
                </button>

                {showServerDropdown && (
                  <div className="absolute right-0 mt-2 w-48 max-h-60 overflow-y-auto bg-[#151515]/95 backdrop-blur-xl rounded-xl shadow-lg border border-gray-700 z-50">
                    {[1, 2, 3, 4, 5, 6].map((num) => (
                      <button
                        key={num}
                        onClick={() => {
                          setSelectedServer(`Media ${num}`);
                          localStorage.setItem(
                            "selectedVideoServer",
                            `Media ${num}`
                          );
                          setShowServerDropdown(false);
                        }}
                        className="w-full px-4 py-3 text-sm flex items-center gap-3 hover:bg-[#151515]/50 transition-colors first:rounded-t-xl last:rounded-b-xl"
                      >
                        <div
                          className={`w-2 h-2 rounded-full ${
                            selectedServer === `Media ${num}`
                              ? "bg-blue-500"
                              : "bg-gray-600"
                          }`}
                        />
                        <span>Media {num}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Cast Section */}
          {!isFullScreen && movie && (
            <div className="mt-8 rounded-2xl border border-white/10 bg-[#151515]/80 p-4 sm:p-5">
              <div className="mb-4 flex items-center gap-2">
                <NotebookPen className="h-5 w-5 text-green-400" />
                <h2 className="text-lg font-semibold">Catatan Pribadi</h2>
              </div>
              <div className="grid gap-4 md:grid-cols-[1fr_1.5fr]">
                <div className="space-y-3">
                  <div>
                    <label className="mb-2 block text-xs uppercase tracking-wide text-gray-500">
                      Rating pribadi
                    </label>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((rating) => (
                        <button
                          key={rating}
                          onClick={() =>
                            setPersonalReview(
                              savePersonalReview("movie", id, { rating })
                            )
                          }
                          className={`rounded-md p-1 ${
                            personalReview.rating >= rating
                              ? "text-yellow-400"
                              : "text-gray-600 hover:text-yellow-300"
                          }`}
                        >
                          <Star className="h-4 w-4 fill-current" />
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    value={personalReview.collection}
                    onChange={(event) =>
                      setPersonalReview(
                        savePersonalReview("movie", id, {
                          collection: event.target.value,
                        })
                      )
                    }
                    placeholder="Collection, contoh: Film hujan"
                    className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none focus:border-green-500"
                  />
                  <button
                    onClick={() =>
                      setPersonalReview(
                        savePersonalReview("movie", id, {
                          rewatch: !personalReview.rewatch,
                        })
                      )
                    }
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
                      personalReview.rewatch
                        ? "border-green-500 bg-green-500/15 text-green-200"
                        : "border-white/10 text-gray-300 hover:border-green-500/40"
                    }`}
                  >
                    <RotateCcw className="h-4 w-4" /> Rewatch List
                  </button>
                </div>
                <textarea
                  value={personalReview.note}
                  onChange={(event) => setPersonalReview({ ...personalReview, note: event.target.value })}
                  onBlur={() =>
                    setPersonalReview(
                      savePersonalReview("movie", id, {
                        note: personalReview.note,
                      })
                    )
                  }
                  rows={5}
                  placeholder="Tulis review atau catatan pribadi setelah nonton..."
                  className="w-full resize-none rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none focus:border-green-500"
                />
              </div>
            </div>
          )}

          {movie?.credits?.cast && (
            <div className={`${isFullScreen ? "px-4" : ""} mt-8`}>
              <div className="max-w-7xl mx-auto">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-semibold text-gray-200">Cast</h2>
                  {movie.credits.cast.length > 6 && (
                    <button
                      onClick={() => setIsCastExpanded(!isCastExpanded)}
                      className="text-blue-400 hover:text-blue-300 text-sm font-medium"
                    >
                      {isCastExpanded ? "Show Less" : "View All"}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                  {movie.credits.cast
                    .slice(0, isCastExpanded ? movie.credits.cast.length : 6)
                    .map((actor: any) => (
                      <div
                        key={actor.id}
                        className="group bg-[#151515] rounded-lg overflow-hidden hover:bg-[#202020] transition-colors"
                      >
                        <div className="aspect-[2/3] relative">
                          <Image
                            src={
                              actor.profile_path
                                ? `https://image.tmdb.org/t/p/w300${actor.profile_path}`
                                : "/no-avatar.png"
                            }
                            alt={actor.name}
                            fill
                            className="object-cover"
                            sizes="(max-width: 640px) 30vw, 15vw"
                            loading="lazy"
                          />
                        </div>
                        <div className="p-3">
                          <p className="text-sm font-medium text-white truncate">
                            {actor.name}
                          </p>
                          <p className="text-xs text-gray-400 truncate mt-1">
                            {actor.character}
                          </p>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </>
  );
}

export default Watch;
