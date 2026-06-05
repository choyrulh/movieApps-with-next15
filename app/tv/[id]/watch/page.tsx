"use client";

import { useCallback, useMemo } from "react";
import { getDetailShow, getSeasonDetails } from "@/Service/fetchMovie";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  Clock,
  Monitor,
  ChevronDown,
  Film,
  Users,
  Expand,
  Shrink,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  NotebookPen,
  Star,
  RotateCcw,
} from "lucide-react";
import {
  getShowProgressUser,
  addRecentlyWatched,
  getVideoProgress,
} from "@/Service/fetchUser";
import { Metadata } from "@/app/Metadata";
import { throttle } from "@/lib/function/throttle";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import { getPersonalReview, savePersonalReview } from "@/lib/personalization";

const VISUAL_UPDATE_MS = 60_000;
const SAVE_INTERVAL_MS = 60_000;
const MIN_DIFF_TO_SAVE = 2;

function Page() {
  const pathname = usePathname();
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const id = pathname.split("/")[2];

  // URL params take priority over progress-based default
  const initialSeason = searchParams.get("season") || "1";
  const initialEpisode = searchParams.get("episode") || "1";

  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showServerDropdown, setShowServerDropdown] = useState(false);
  const [season, setSeason] = useState(initialSeason);
  const [episode, setEpisode] = useState(initialEpisode);
  const [selectedServer, setSelectedServer] = useState("Media 1");

  // Track whether the URL provided explicit season/episode, so we don't
  // override it with last-watched progress lookup.
  const urlOverrideRef = useRef<boolean>(
    !!(searchParams.get("season") || searchParams.get("episode"))
  );

  // Display-only (throttled)
  const [displayProgress, setDisplayProgress] = useState({
    watched: 0,
    duration: 0,
    percentage: 0,
  });

  // Resume time used in iframe URL — set sekali per perubahan episode
  const [resumeTime, setResumeTime] = useState(0);

  const [showSeasonDropdown, setShowSeasonDropdown] = useState(false);
  const [isCastExpanded, setIsCastExpanded] = useState(false);
  const [showContent, setShowContent] = useState<"episodes" | "cast">(
    "episodes"
  );
  const [personalReview, setPersonalReview] = useState({
    rating: 0,
    note: "",
    collection: "",
    rewatch: false,
    updatedAt: "",
  });

  const videoProgressRef = useRef({ watched: 0, duration: 0, percentage: 0 });
  const lastSavedRef = useRef({ watched: 0, duration: 0 });
  const showRef = useRef<any>(null);
  const seasonRef = useRef(season);
  const episodeRef = useRef(episode);
  const videoPlayerRef = useRef<HTMLDivElement>(null);
  const activeEpisodeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    seasonRef.current = season;
  }, [season]);

  useEffect(() => {
    episodeRef.current = episode;
  }, [episode]);

  // Query Data Show
  const { data: show, isError } = useQuery<any>({
    queryKey: ["showDetail", id],
    queryFn: () =>
      getDetailShow(id as unknown as number, {
        append_to_response: "credits",
      }),
    staleTime: 5 * 60 * 1000,
    retry: 2,
  });

  useEffect(() => {
    showRef.current = show;
  }, [show]);

  // Query General Progress (untuk list episode)
  const { data: progress } = useQuery<any>({
    queryKey: ["progress", id],
    queryFn: () => getShowProgressUser(id as unknown as string),
    staleTime: 5 * 60 * 1000,
    retry: 2,
  });

  const { data: seasonData } = useQuery<any>({
    queryKey: ["seasonDetails", id, season],
    queryFn: () => getSeasonDetails(id, season),
    enabled: !!show?.id,
  });

  // Load saved server preference (once)
  useEffect(() => {
    const savedServer = localStorage.getItem("selectedVideoServer");
    if (savedServer) setSelectedServer(savedServer);
  }, []);

  useEffect(() => {
    if (!id) return;
    setPersonalReview(getPersonalReview("tv", id));
  }, [id]);

  const preferences = user?.data?.preferences;
  const shouldAutoplay = preferences?.autoplay ?? true;

  // ==========================================
  // 1. SAVE PROGRESS FUNCTION
  // ==========================================
  const saveProgress = useCallback(async () => {
    const current = videoProgressRef.current;
    const show = showRef.current;
    if (!show) return;
    if (current.duration === 0 || current.watched === 0) return;

    const historyItem = {
      type: "tv" as const,
      contentId: Number(show.id),
      season: parseInt(seasonRef.current),
      episode: parseInt(episodeRef.current),
      title: show.name,
      poster: show.poster_path,
      backdrop_path: show.backdrop_path,
      totalDuration: current.duration,
      durationWatched: current.watched,
      progressPercentage: current.percentage,
      genres: show.genres?.map((g: any) => g.name) || [],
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
    if (!show) return;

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
  }, [show, saveProgress]);

  // ==========================================
  // 3. FETCH SPECIFIC EPISODE PROGRESS (RESUME)
  // ==========================================
  useEffect(() => {
    if (!id || !season || !episode) return;
    let cancelled = false;

    const getProgress = async () => {
      // Reset
      setDisplayProgress({ watched: 0, duration: 0, percentage: 0 });
      setResumeTime(0);
      videoProgressRef.current = { watched: 0, duration: 0, percentage: 0 };
      lastSavedRef.current = { watched: 0, duration: 0 };

      try {
        const data = await getVideoProgress({
          type: "tv",
          id,
          season,
          episode,
        });
        if (cancelled || !data || !data.watched) return;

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
        console.error("Error fetching episode progress", error);
      }
    };

    getProgress();
    return () => {
      cancelled = true;
    };
  }, [id, season, episode]);

  // ==========================================
  // 4. UNIFIED EVENT LISTENER (THROTTLED)
  // ==========================================
  useEffect(() => {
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
          const key = `s${season}e${episode}`;
          if (mediaData && mediaData[id]?.show_progress?.[key]?.progress) {
            const { watched, duration } =
              mediaData[id].show_progress[key].progress;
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
          if (String(data.tmdbId) === id && data.mediaType === "tv") {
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
          if (
            String(rawData?.id) === id &&
            String(rawData?.season) === season &&
            String(rawData?.episode) === episode
          ) {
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

    const handleBeforeUnload = () => {
      if (videoProgressRef.current.watched > 0) {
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
  }, [id, season, episode, selectedServer, saveProgress]);

  // ==========================================
  // INITIALIZE LAST WATCHED (only when URL has no override)
  // ==========================================
  useEffect(() => {
    if (urlOverrideRef.current) return;
    if (progress?.episodes?.length > 0) {
      const lastWatched = progress.episodes.reduce(
        (latest: any, current: any) =>
          new Date(current.watchedDate) > new Date(latest.watchedDate)
            ? current
            : latest
      );

      if (lastWatched) {
        setSeason(lastWatched.season.toString());
        setEpisode(lastWatched.episode.toString());
      }
    }
  }, [progress]);

  // ==========================================
  // KEYBOARD SHORTCUTS
  // ==========================================
  // Use a ref so the listener can call the latest navigation handler
  // without re-binding on each render (and avoiding TDZ issues).
  const navHandlerRef = useRef<((type: "prev" | "next") => void) | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable
      ) {
        return;
      }

      switch (e.key) {
        case "f":
        case "F":
          e.preventDefault();
          setIsFullScreen((v) => !v);
          break;
        case "ArrowLeft":
          if (e.shiftKey || e.altKey) {
            e.preventDefault();
            navHandlerRef.current?.("prev");
          }
          break;
        case "ArrowRight":
          if (e.shiftKey || e.altKey) {
            e.preventDefault();
            navHandlerRef.current?.("next");
          }
          break;
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  // ==========================================
  // SCROLL TO ACTIVE EPISODE
  // ==========================================
  useEffect(() => {
    if (showContent === "episodes" && activeEpisodeRef.current) {
      activeEpisodeRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [season, episode, showContent, seasonData]);

  // ==========================================
  // HELPER & RENDER
  // ==========================================

  const getVideoUrl = () => {
    const playTime = Math.floor(resumeTime || 0);

    switch (selectedServer) {
      case "Media 1":
        return `https://vidlink.pro/tv/${id}/${season}/${episode}?startAt=${playTime}`;
      case "Media 2":
        return `https://vidsrc.cc/v2/embed/tv/${id}/${season}/${episode}?autoPlay=${shouldAutoplay}&startAt=${playTime}`;
      case "Media 3":
        return `https://vidsrc.cc/v3/embed/tv/${id}/${season}/${episode}?autoPlay=${shouldAutoplay}&startAt=${playTime}`;
      case "Media 4":
        return `https://player.videasy.net/tv/${id}/${season}/${episode}?progress=${playTime}`;
      case "Media 5":
        return `https://vidsrc.to/embed/tv/${id}/${season}/${episode}`;
      case "Media 6":
        return `https://player.videasy.net/tv/${id}/${season}/${episode}?progress=${playTime}`;
      default:
        return `https://vidlink.pro/tv/${id}/${season}/${episode}?startAt=${playTime}`;
    }
  };

  if (isError) {
    return (
      <div className="min-h-screen bg-[#151515] text-white p-4 flex items-center justify-center">
        Error loading data
      </div>
    );
  }

  const selectedSeasonData = show?.seasons?.find(
    (s: any) => s.season_number === parseInt(season)
  );

  const episodes = seasonData?.episodes || [];
  const currentEpisodeData =
    selectedSeasonData?.episodes?.[parseInt(episode) - 1];

  // Navigation Logic
  const currentEpisodeIndex = useMemo(() => {
    return episodes.findIndex(
      (ep: any) => ep.episode_number === parseInt(episode)
    );
  }, [episode, episodes]);

  const hasPreviousEpisode = currentEpisodeIndex > 0;
  const hasNextEpisode = currentEpisodeIndex < episodes.length - 1;

  const handleEpisodeNavigation = useCallback(
    (type: "prev" | "next") => {
      // Setelah user navigate manual, lupakan URL override agar sinkron lagi
      urlOverrideRef.current = true;
      if (type === "prev" && hasPreviousEpisode) {
        setEpisode(episodes[currentEpisodeIndex - 1].episode_number.toString());
      }
      if (type === "next" && hasNextEpisode) {
        setEpisode(episodes[currentEpisodeIndex + 1].episode_number.toString());
      }
    },
    [hasPreviousEpisode, hasNextEpisode, currentEpisodeIndex, episodes]
  );

  // Keep keyboard shortcut ref in sync with the latest navigation handler
  navHandlerRef.current = handleEpisodeNavigation;

  const handleEpisodeChange = useCallback((episodeNumber: string) => {
    urlOverrideRef.current = true;
    setEpisode(episodeNumber);
    setTimeout(() => {
      videoPlayerRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  }, []);

  return (
    <>
      <Metadata
        seoTitle={`${show?.name} - Watch SlashVerse`}
        seoDescription={show?.overview}
        seoKeywords={show?.genres?.map((genre: any) => genre.name).join(", ")}
      />

      <div className="min-h-screen text-white pb-20">
        <main
          className={`mx-auto transition-all duration-300 ${
            isFullScreen ? "max-w-full" : "px-4"
          }`}
        >
          {/* Header Section */}
          {!isFullScreen && (
            <div className="mx-auto px-4 pt-8">
              <div className="flex flex-col lg:flex-row gap-8 mb-8">
                <div className="flex-1 space-y-4">
                  <Link href={`/tv/${id}`}>
                    <h1 className="text-4xl font-bold text-gradient bg-gradient-to-r from-green-400 to-purple-500 bg-clip-text text-transparent">
                      {show?.name}
                    </h1>
                  </Link>

                  <div className="flex flex-wrap gap-4 text-sm">
                    <div className="badge badge-info">
                      ⭐ {show?.vote_average?.toFixed(1)} / 10
                    </div>
                    {show?.genres?.map((genre: any) => (
                      <div key={genre.id} className="badge badge-outline">
                        {genre.name}
                      </div>
                    ))}
                    {displayProgress.percentage > 0 && (
                      <div className="badge badge-ghost text-green-400 font-bold">
                        Resume: {Math.round(displayProgress.percentage)}%
                      </div>
                    )}
                  </div>
                  <p className="text-gray-300 leading-relaxed">
                    {currentEpisodeData?.overview || show?.overview}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Main Content Area */}
          <div
            className={`flex flex-col gap-6 ${
              isFullScreen ? "lg:flex-col" : "lg:flex-row"
            }`}
          >
            {/* Left Column - Video Player */}
            <div
              className={isFullScreen ? "w-full overflow-hidden" : "lg:w-2/3"}
            >
              <div
                ref={videoPlayerRef}
                className="relative group aspect-video shadow-xl"
              >
                <div className="absolute inset-0 bg-black rounded-xl overflow-hidden">
                  <iframe
                    src={getVideoUrl()}
                    className="w-full h-full"
                    allowFullScreen
                    scrolling="no"
                    frameBorder="0"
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
                      <span className="text-sm font-medium">
                        {selectedServer}
                      </span>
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
                            title={
                              num === 5
                                ? "vidsrc.to (tidak support resume)"
                                : undefined
                            }
                          >
                            <div
                              className={`w-2 h-2 rounded-full ${
                                selectedServer === `Media ${num}`
                                  ? "bg-green-500"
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

              {/* Episode Navigation Buttons */}
              <div className="mt-4 flex justify-between items-center gap-4">
                <button
                  onClick={() => handleEpisodeNavigation("prev")}
                  disabled={!hasPreviousEpisode}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
                    hasPreviousEpisode
                      ? "bg-green-600/20 hover:bg-green-600/40 text-green-400"
                      : "bg-[#151515]/30 text-gray-600 cursor-not-allowed"
                  }`}
                >
                  <ChevronLeft className="w-5 h-5" />
                  <span className="hidden sm:block">Previous</span>
                </button>

                <div className="text-center">
                  <span className="text-sm text-gray-400">
                    Season {season} • Episode {episode}
                  </span>
                </div>

                <button
                  onClick={() => handleEpisodeNavigation("next")}
                  disabled={!hasNextEpisode}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
                    hasNextEpisode
                      ? "bg-green-600/20 hover:bg-green-600/40 text-green-400"
                      : "bg-[#151515]/30 text-gray-600 cursor-not-allowed"
                  }`}
                >
                  <span className="hidden sm:block">Next</span>
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              {!isFullScreen && show && (
                <div className="mt-5 rounded-2xl border border-white/10 bg-[#151515]/80 p-4">
                  <div className="mb-4 flex items-center gap-2">
                    <NotebookPen className="h-5 w-5 text-green-400" />
                    <h2 className="text-lg font-semibold">Catatan Pribadi</h2>
                  </div>
                  <div className="grid gap-4 md:grid-cols-[1fr_1.5fr]">
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-1">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((rating) => (
                          <button
                            key={rating}
                            onClick={() =>
                              setPersonalReview(
                                savePersonalReview("tv", id, { rating })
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
                      <input
                        value={personalReview.collection}
                        onChange={(event) =>
                          setPersonalReview(
                            savePersonalReview("tv", id, {
                              collection: event.target.value,
                            })
                          )
                        }
                        placeholder="Collection, contoh: Series santai"
                        className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none focus:border-green-500"
                      />
                      <button
                        onClick={() =>
                          setPersonalReview(
                            savePersonalReview("tv", id, {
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
                      onChange={(event) =>
                        setPersonalReview({ ...personalReview, note: event.target.value })
                      }
                      onBlur={() =>
                        setPersonalReview(
                          savePersonalReview("tv", id, {
                            note: personalReview.note,
                          })
                        )
                      }
                      rows={5}
                      placeholder="Tulis catatan perasaan, episode penting, atau alasan lanjut nonton..."
                      className="w-full resize-none rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none focus:border-green-500"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Right Column - Playlist */}
            <div
              className={`bg-[#151515]/50 rounded-xl p-4 flex flex-col ${
                isFullScreen ? "lg:w-auto h-[500px]" : "lg:w-1/3 h-[700px]"
              }`}
            >
              {/* Toggle Buttons */}
              <div className="flex mb-4 border-b border-gray-700">
                <button
                  onClick={() => setShowContent("episodes")}
                  className={`flex-1 py-2 px-4 flex items-center justify-center gap-2 ${
                    showContent === "episodes"
                      ? "text-green-400 border-b-2 border-green-400"
                      : "text-gray-400 hover:text-gray-300"
                  }`}
                >
                  <Film className="w-5 h-5" />
                  <span>Episodes</span>
                </button>
                <button
                  onClick={() => setShowContent("cast")}
                  className={`flex-1 py-2 px-4 flex items-center justify-center gap-2 ${
                    showContent === "cast"
                      ? "text-green-400 border-b-2 border-green-400"
                      : "text-gray-400 hover:text-gray-300"
                  }`}
                >
                  <Users className="w-5 h-5" />
                  <span>Cast</span>
                </button>
              </div>

              {/* Content Area */}
              <div className="overflow-y-auto max-h-[600px] scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-gray-800">
                {showContent === "episodes" ? (
                  <>
                    {/* Season Selector */}
                    <div className="mb-4 ">
                      <select
                        value={season}
                        onChange={(e) => {
                          urlOverrideRef.current = true;
                          setSeason(e.target.value);
                          setEpisode("1");
                        }}
                        className="w-auto bg-[#151515]/50 border border-gray-600 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-green-500"
                      >
                        {show?.seasons?.map((s: any) => (
                          <option
                            key={s.season_number}
                            value={s.season_number.toString()}
                          >
                            Season {s.season_number} ({s.episode_count}{" "}
                            episodes)
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Episode List */}
                    <div className="space-y-3">
                      {episodes.map((ep: any) => {
                        const epProgress =
                          progress?.episodes?.find(
                            (e: any) =>
                              e.season === parseInt(season) &&
                              e.episode === ep.episode_number
                          )?.progressPercentage || 0;

                        const isCurrentEpisode =
                          episode === ep.episode_number.toString();
                        const hasProgress = epProgress > 0;
                        const episodeImage = ep.still_path
                          ? `https://image.tmdb.org/t/p/w300${ep.still_path}`
                          : show?.poster_path
                          ? `https://image.tmdb.org/t/p/w300${show.poster_path}`
                          : "/no-image.png";

                        return (
                          <div
                            key={ep.id}
                            ref={isCurrentEpisode ? activeEpisodeRef : null}
                            onClick={() =>
                              handleEpisodeChange(ep.episode_number.toString())
                            }
                            className={`group p-3 rounded-lg cursor-pointer transition-all ${
                              isCurrentEpisode
                                ? "bg-green-600/20 border border-green-500/50"
                                : "bg-[#151515]/30 hover:bg-[#151515]/50"
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              {/* Episode Image */}
                              <div className="relative w-[7rem] h-[7rem] rounded-lg flex-shrink-0 overflow-hidden">
                                <Image
                                  src={episodeImage}
                                  alt={`Episode ${ep.episode_number} - ${ep.name}`}
                                  fill
                                  className={`object-cover transition-opacity duration-300 ${
                                    isCurrentEpisode
                                      ? "opacity-100"
                                      : "opacity-90 group-hover:opacity-100"
                                  }`}
                                  sizes="(max-width: 640px) 20vw, 10vw"
                                  loading="lazy"
                                  placeholder="blur"
                                  blurDataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkqAcAAIUAgUW0RjgAAAAASUVORK5CYII="
                                />
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex justify-between items-start">
                                  <h4 className="font-medium text-white truncate">
                                    {ep.name || `Episode ${ep.episode_number}`}
                                  </h4>
                                  {hasProgress && (
                                    <div className="w-16 h-1.5 bg-[#151515] rounded-full ml-2 mt-1">
                                      <div
                                        className="h-full bg-green-500 rounded-full transition-[width] duration-300"
                                        style={{ width: `${epProgress}%` }}
                                      />
                                    </div>
                                  )}
                                </div>

                                {/* Episode Metadata */}
                                <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                                  <div className="flex items-center gap-1">
                                    <Calendar className="w-3 h-3" />
                                    <span>
                                      {ep.air_date
                                        ? new Date(
                                            ep.air_date
                                          ).toLocaleDateString()
                                        : "N/A"}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    <span>
                                      {ep.runtime ||
                                        show?.episode_run_time?.[0] ||
                                        "N/A"}
                                      m
                                    </span>
                                  </div>
                                </div>

                                {/* Episode Description */}
                                {ep.overview && (
                                  <p className="mt-2 text-xs text-gray-300 line-clamp-2">
                                    {ep.overview}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  /* Cast Section */
                  <div className="space-y-4">
                    {/* Section Header */}
                    <div className="flex justify-between items-center px-2">
                      <h3 className="text-lg font-medium text-white">
                        Cast Members
                      </h3>
                      {show?.credits?.cast.length > 6 && (
                        <button
                          onClick={() => setIsCastExpanded(!isCastExpanded)}
                          className="text-xs text-green-400 hover:text-green-300 flex items-center gap-1"
                        >
                          {isCastExpanded ? (
                            <>
                              <ChevronUp className="w-3 h-3" />
                              <span>Show Less</span>
                            </>
                          ) : (
                            <>
                              <span>View All</span>
                              <ChevronDown className="w-3 h-3" />
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {/* Cast Grid - 2 Columns */}
                    <div className="grid grid-cols-2 gap-3">
                      {show?.credits?.cast
                        .slice(0, isCastExpanded ? show.credits.cast.length : 6)
                        .map((actor: any) => (
                          <div
                            key={actor.id}
                            className="flex items-center gap-3 p-2 rounded-lg bg-[#151515]/30 hover:bg-[#151515]/50 transition-colors"
                          >
                            {/* Actor Avatar */}
                            <div className="relative w-16 h-16 min-w-[4rem] rounded-full overflow-hidden border border-gray-600">
                              <Image
                                src={
                                  actor.profile_path
                                    ? `https://image.tmdb.org/t/p/w185${actor.profile_path}`
                                    : "/no-avatar.png"
                                }
                                alt={actor.name}
                                fill
                                className="object-cover"
                                sizes="64px"
                                loading="lazy"
                                quality={80}
                              />
                            </div>

                            {/* Actor Info */}
                            <div className="flex-1 min-w-0">
                              <h3 className="text-sm font-medium text-white truncate">
                                {actor.name}
                              </h3>
                              {actor.character && (
                                <p className="text-xs text-gray-400 mt-0.5 truncate">
                                  as {actor.character}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}

export default Page;
