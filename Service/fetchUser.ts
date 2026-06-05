import {
  fetchUserProfileAPI,
  getWatchlistUserAPI,
  getHistoryWatchUserAPI,
  getFavoritesUserAPI,
  getStatsUserAPI,
  getEpisodeAndSeasonUserAPI,
  getShowProgressUserAPI,
  getMovieProgressUserAPI,
  fetchVideoProgress as fetchVideoProgressAPI,
  addRecentlyWatched as addRecentlyWatchedAPI,
} from "./actionUser";

const MAX_LOCAL_HISTORY_ENTRIES = 50;
const MAX_LOCAL_GENRES = 5;
const MAX_PROGRESS_SECONDS = 24 * 60 * 60;

export const getCookie = (name: string) => {
  if (typeof document === "undefined") return null;
  const cookies = document.cookie.split("; ");
  const cookie = cookies.find((row) => row.startsWith(`${name}=`));
  return cookie ? cookie.split("=")[1] : null;
};

// Kept for backward compatibility if used elsewhere, but ideally should use hooks
export const getToken: any = () => {
  if (typeof window !== "undefined") {
    const userData = localStorage.getItem("user");
    if (userData) {
      try {
        const userObj = JSON.parse(userData);
        return userObj;
      } catch (error) {
        console.error("Error parsing user data:", error);
        return "";
      }
    }
  }
  return "";
};

export const fetchUserProfile = async () => {
  return await fetchUserProfileAPI();
};

export const getWatchlistUser = async () => {
  return await getWatchlistUserAPI();
};

export const getHistoryWatchUser = async (page = 1) => {
  return await getHistoryWatchUserAPI(page);
};

export const getFavoritesUser = async () => {
  return await getFavoritesUserAPI();
};

export const getStatsUser = async (type: "week" | "month" = "week") => {
  return await getStatsUserAPI(type);
};

const clampNumber = (value: unknown, min = 0, max = MAX_PROGRESS_SECONDS) => {
  const number = Number(value || 0);
  if (!Number.isFinite(number)) return min;
  return Math.min(Math.max(number, min), max);
};

const compactGenres = (genres: unknown) => {
  return Array.isArray(genres) ? genres.slice(0, MAX_LOCAL_GENRES) : [];
};

// get episode and season tv by user
export const getEpisodeAndSeasonUser = async ({ id, season, episode }: any) => {
  return await getEpisodeAndSeasonUserAPI({ id, season, episode });
};

// get progress tv by user
// Fungsi untuk mendapatkan progress (handle both API dan localStorage)
export const getShowProgressUser = async (id: string) => {
  const token = getCookie("user");

  // Jika ada token, ambil dari API lewat Server Action
  if (token) {
    const data = await getShowProgressUserAPI(id);
    if (data) return data;
  }

  // Jika tidak ada token (atau API fail/null), ambil dari localStorage
  try {
    if (typeof window === "undefined") return null;
    const history = JSON.parse(localStorage.getItem("watchHistory") || "{}");
    const showData = history[id];

    if (!showData || !showData.seasons) return null;

    // Transformasi data localStorage ke format API
    const transformedData = {
      contentId: showData.contentId,
      episodes: Object.entries(showData.seasons).flatMap(
        ([season, seasonData]: any) =>
          Object.entries(seasonData.episodes).map(
            ([episode, episodeData]: any) => ({
              season: parseInt(season),
              episode: parseInt(episode),
              title: episodeData.episode_title,
              durationWatched: episodeData.progress.watched,
              totalDuration: episodeData.progress.duration,
              progressPercentage: episodeData.progress.percentage,
              watched: episodeData.progress.watched,
              duration: episodeData.progress.duration,
              isCompleted: episodeData.progress.percentage >= 90,
              watchedDate: episodeData.last_updated,
            }),
          ),
      ),
      totalEpisodesWatched: Object.values(showData.seasons).reduce(
        (acc: number, season: any) => acc + Object.keys(season.episodes).length,
        0,
      ),
      hasWatchedEpisodes: true,
    };

    return transformedData;
  } catch (error) {
    console.error("Error parsing localStorage data:", error);
    return null;
  }
};

/**
 * Unified dispatcher for fetching watch progress.
 * - Authenticated: hits backend.
 * - Guest: reads localStorage (movie flat, tv nested).
 */
export const getVideoProgress = async ({
  type,
  id,
  season,
  episode,
}: {
  type: "movie" | "tv";
  id: string | number;
  season?: string | number;
  episode?: string | number;
}) => {
  const token = getCookie("user");

  if (token) {
    return await fetchVideoProgressAPI({ type, id, season, episode });
  }

  try {
    if (typeof window === "undefined") return null;
    const history = JSON.parse(localStorage.getItem("watchHistory") || "{}");
    const item = history[id];
    if (!item) return null;

    if (type === "movie") {
      const progress = item.progress;
      if (!progress || !progress.watched) return null;
      return {
        watched: progress.watched,
        duration: progress.duration || 0,
        percentage:
          progress.percentage ||
          (progress.duration ? (progress.watched / progress.duration) * 100 : 0),
      };
    }

    // TV
    const ep = item.seasons?.[String(season)]?.episodes?.[String(episode)];
    if (!ep?.progress?.watched) return null;
    return {
      watched: ep.progress.watched,
      duration: ep.progress.duration || 0,
      percentage:
        ep.progress.percentage ||
        (ep.progress.duration
          ? (ep.progress.watched / ep.progress.duration) * 100
          : 0),
    };
  } catch (error) {
    console.error("Error reading local progress:", error);
    return null;
  }
};

/**
 * Trim localStorage watchHistory to most recent N entries to avoid quota issues.
 */
const pruneWatchHistory = (history: Record<string, any>) => {
  const keys = Object.keys(history);
  if (keys.length <= MAX_LOCAL_HISTORY_ENTRIES) return history;

  const getTimestamp = (item: any): number => {
    if (item?.last_update) return new Date(item.last_update).getTime();
    if (item?.last_updated) return new Date(item.last_updated).getTime();
    if (item?.update_at) return new Date(item.update_at).getTime();
    return 0;
  };

  const sorted = keys
    .map((k) => ({ key: k, ts: getTimestamp(history[k]) }))
    .sort((a, b) => b.ts - a.ts)
    .slice(0, MAX_LOCAL_HISTORY_ENTRIES);

  const pruned: Record<string, any> = {};
  for (const { key } of sorted) {
    pruned[key] = history[key];
  }
  return pruned;
};

// Fungsi untuk menyimpan progress (handle both API dan localStorage)
export const addRecentlyWatched = async (historyItem: any) => {
  const token = getCookie("user");

  try {
    // Jika ada token, simpan ke API lewat Server Action
    if (token) {
      await addRecentlyWatchedAPI(historyItem);
      return;
    }

    if (typeof window === "undefined") return;

    const history = JSON.parse(localStorage.getItem("watchHistory") || "{}");
    const showId = historyItem.contentId;
    const isTV = historyItem.type === "tv";
    const now = new Date().toISOString();

    const durationWatched = Math.round(clampNumber(historyItem.durationWatched));
    const totalDuration = Math.round(clampNumber(historyItem.totalDuration));
    const computedPercentage = Math.round(
      clampNumber(
        historyItem.progressPercentage ||
          (totalDuration ? (durationWatched / totalDuration) * 100 : 0),
        0,
        100,
      ) * 10,
    ) / 10;

    let updatedEntry: any;

    if (isTV) {
      const existing = history[showId] || {};
      updatedEntry = {
        ...existing,
        contentId: showId,
        id: showId,
        title: historyItem.title,
        type: "tv",
        backdrop_path: historyItem.backdrop_path,
        poster_path: historyItem.poster,
        seasons: {
          ...(existing.seasons || {}),
          [historyItem.season]: {
            episodes: {
              ...(existing.seasons?.[historyItem.season]?.episodes || {}),
              [historyItem.episode]: {
                progress: {
                  watched: durationWatched,
                  duration: totalDuration,
                  percentage: computedPercentage,
                },
                last_updated: now,
                episode_title: historyItem.title,
              },
            },
          },
        },
        last_updated: now,
        last_update: now,
      };
    } else {
      // Movie: flat structure
      updatedEntry = {
        id: showId,
        contentId: showId,
        type: "movie",
        title: historyItem.title,
        poster_path: historyItem.poster,
        backdrop_path: historyItem.backdrop_path,
        genres: compactGenres(historyItem.genres),
        progress: {
          watched: durationWatched,
          duration: totalDuration,
          percentage: computedPercentage,
        },
        last_update: now,
        last_updated: now,
      };
    }

    const merged = { ...history, [showId]: updatedEntry };
    const pruned = pruneWatchHistory(merged);

    localStorage.setItem("watchHistory", JSON.stringify(pruned));
  } catch (error) {
    console.error("Error saving progress:", error);
  }
};
