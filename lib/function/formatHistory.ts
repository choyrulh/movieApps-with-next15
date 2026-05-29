/**
 * Helpers for normalizing watch history records from API or localStorage
 * into a consistent shape used by the UI.
 */

export interface NormalizedHistoryItem {
  id: number | string;
  _uniqueId: string;
  _id?: string;
  contentId?: number | string;
  type: "movie" | "tv";
  title: string;
  poster?: string;
  poster_path?: string;
  backdrop_path?: string;
  release_date?: string;
  season?: number | null;
  episode?: number | null;
  episode_title?: string | null;
  progress: {
    watched: number;
    duration: number;
    percentage: number;
  };
  last_update: string;
  _sortTimestamp: number;
}

const safePercentage = (watched: number, duration: number, fallback = 0) => {
  if (typeof fallback === "number" && fallback > 0) return Math.min(fallback, 100);
  if (!duration || duration <= 0) return 0;
  return Math.min(Math.round((watched / duration) * 100), 100);
};

export const formatAuthHistoryItem = (item: any): NormalizedHistoryItem => {
  const watched = Number(item.durationWatched) || 0;
  const duration = Number(item.totalDuration) || 0;
  const percentage = safePercentage(watched, duration, parseFloat(item.progressPercentage));
  const ts = new Date(item.watchedDate || item.updatedAt || item.createdAt || 0).getTime();

  return {
    id: item.contentId ?? item.id,
    _uniqueId: item._id || `${item.contentId}-${item.season ?? "m"}-${item.episode ?? "0"}`,
    _id: item._id,
    contentId: item.contentId,
    type: item.type,
    title: item.title,
    poster: item.poster,
    poster_path: item.poster,
    backdrop_path: item.backdrop_path,
    release_date: item.release_date,
    season: item.season ?? null,
    episode: item.episode ?? null,
    episode_title: null,
    progress: { watched, duration, percentage },
    last_update: ts ? new Date(ts).toISOString() : new Date().toISOString(),
    _sortTimestamp: ts,
  };
};

export const formatLocalHistoryItem = (item: any): NormalizedHistoryItem => {
  let progress = { watched: 0, duration: 0, percentage: 0 };
  let season: number | null = null;
  let episode: number | null = null;
  let episodeTitle: string | null = null;
  let latest = 0;

  if (item.type === "tv" && item.seasons) {
    Object.entries(item.seasons).forEach(([sNum, sData]: [string, any]) => {
      Object.entries(sData.episodes || {}).forEach(
        ([eNum, eData]: [string, any]) => {
          const ts = new Date(eData.last_updated || eData.last_update || 0).getTime();
          if (ts > latest) {
            season = parseInt(sNum);
            episode = parseInt(eNum);
            latest = ts;
            const p = eData.progress || {};
            progress = {
              watched: p.watched || 0,
              duration: p.duration || 0,
              percentage: safePercentage(p.watched || 0, p.duration || 0, p.percentage),
            };
            episodeTitle = eData.episode_title || null;
          }
        },
      );
    });
  } else {
    const p = item.progress || {};
    progress = {
      watched: p.watched || 0,
      duration: p.duration || 0,
      percentage: safePercentage(p.watched || 0, p.duration || 0, p.percentage),
    };
    latest = new Date(item.last_update || item.last_updated || item.update_at || 0).getTime();
  }

  const id = item.contentId ?? item.id;
  return {
    id,
    _uniqueId: `${id}-${season ?? "movie"}-${episode ?? "0"}`,
    contentId: id,
    type: item.type,
    title: item.title,
    poster: item.poster_path || item.poster,
    poster_path: item.poster_path,
    backdrop_path: item.backdrop_path,
    release_date: item.release_date,
    season,
    episode,
    episode_title: episodeTitle,
    progress,
    last_update: latest ? new Date(latest).toISOString() : new Date().toISOString(),
    _sortTimestamp: latest,
  };
};
