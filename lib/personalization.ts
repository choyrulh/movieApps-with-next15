export type PersonalWatchStatus = "Belum Ditonton" | "Sedang Ditonton" | "Selesai" | "Drop";

export type PersonalWatchlistMeta = {
  category: string;
  status: PersonalWatchStatus;
  note: string;
  updatedAt: string;
};

export type PersonalReview = {
  rating: number;
  note: string;
  collection: string;
  rewatch: boolean;
  updatedAt: string;
};

export type LocalWatchHistoryItem = {
  id: number;
  contentId: number;
  type: "movie" | "tv";
  title: string;
  poster_path?: string;
  backdrop_path?: string;
  genres?: string[];
  progress?: { watched: number; duration: number; percentage: number };
  seasons?: Record<string, { episodes: Record<string, any> }>;
  last_update?: string;
  last_updated?: string;
};

const DEFAULT_CATEGORY = "Nanti Ditonton";
const DEFAULT_STATUS: PersonalWatchStatus = "Belum Ditonton";
const MAX_PERSONAL_REVIEWS = 120;
const MAX_WATCHLIST_META = 200;

const safeParse = <T>(key: string, fallback: T): T => {
  if (typeof window === "undefined") return fallback;
  try {
    return JSON.parse(localStorage.getItem(key) || "") || fallback;
  } catch {
    return fallback;
  }
};

const write = (key: string, value: unknown) => {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, JSON.stringify(value));
};

const pruneByUpdatedAt = <T extends { updatedAt?: string }>(
  items: Record<string, T>,
  maxEntries: number
) => {
  const entries = Object.entries(items);
  if (entries.length <= maxEntries) return items;

  return Object.fromEntries(
    entries
      .sort(([, a], [, b]) => {
        return (
          new Date(b.updatedAt || 0).getTime() -
          new Date(a.updatedAt || 0).getTime()
        );
      })
      .slice(0, maxEntries)
  ) as Record<string, T>;
};

export const getLocalWatchHistory = () => {
  const history = safeParse<Record<string, LocalWatchHistoryItem>>("watchHistory", {});
  return Object.values(history).sort((a, b) => {
    const aTime = new Date(a.last_update || a.last_updated || 0).getTime();
    const bTime = new Date(b.last_update || b.last_updated || 0).getTime();
    return bTime - aTime;
  });
};

export const getContinueWatchingItems = (limit = 8) => {
  return getLocalWatchHistory()
    .map((item) => {
      const latestEpisode = item.type === "tv" ? getLatestEpisode(item) : null;
      const progress = item.type === "tv" ? latestEpisode?.progress : item.progress;
      return { ...item, latestEpisode, progress };
    })
    .filter((item) => item.progress && item.progress.percentage > 0 && item.progress.percentage < 95)
    .slice(0, limit);
};

export const getLatestEpisode = (item: LocalWatchHistoryItem) => {
  const episodes = Object.entries(item.seasons || {}).flatMap(([season, seasonData]) =>
    Object.entries(seasonData.episodes || {}).map(([episode, data]) => ({
      season,
      episode,
      ...data,
    }))
  );

  return episodes.sort((a: any, b: any) => {
    return new Date(b.last_updated || 0).getTime() - new Date(a.last_updated || 0).getTime();
  })[0];
};

export const getPersonalReview = (type: string, id: string | number): PersonalReview => {
  const reviews = safeParse<Record<string, PersonalReview>>("personalReviews", {});
  return (
    reviews[`${type}:${id}`] || {
      rating: 0,
      note: "",
      collection: "",
      rewatch: false,
      updatedAt: "",
    }
  );
};

export const savePersonalReview = (type: string, id: string | number, review: Partial<PersonalReview>) => {
  const reviews = safeParse<Record<string, PersonalReview>>("personalReviews", {});
  const key = `${type}:${id}`;
  reviews[key] = {
    ...getPersonalReview(type, id),
    ...review,
    updatedAt: new Date().toISOString(),
  };
  const pruned = pruneByUpdatedAt(reviews, MAX_PERSONAL_REVIEWS);
  write("personalReviews", pruned);
  return pruned[key];
};

export const getWatchlistMeta = (id: string | number): PersonalWatchlistMeta => {
  const meta = safeParse<Record<string, PersonalWatchlistMeta>>("watchlistMeta", {});
  return (
    meta[String(id)] || {
      category: DEFAULT_CATEGORY,
      status: DEFAULT_STATUS,
      note: "",
      updatedAt: "",
    }
  );
};

export const saveWatchlistMeta = (id: string | number, next: Partial<PersonalWatchlistMeta>) => {
  const meta = safeParse<Record<string, PersonalWatchlistMeta>>("watchlistMeta", {});
  meta[String(id)] = {
    ...getWatchlistMeta(id),
    ...next,
    updatedAt: new Date().toISOString(),
  };
  const pruned = pruneByUpdatedAt(meta, MAX_WATCHLIST_META);
  write("watchlistMeta", pruned);
  return pruned[String(id)];
};

export const getCollectionNames = () => {
  const reviews = safeParse<Record<string, PersonalReview>>("personalReviews", {});
  return Array.from(new Set(Object.values(reviews).map((item) => item.collection).filter(Boolean)));
};

export const getDashboardStatsFromLocal = () => {
  const history = getLocalWatchHistory();
  const totalSeconds = history.reduce((acc, item) => {
    if (item.type === "movie") return acc + (item.progress?.watched || 0);
    const episodes = Object.values(item.seasons || {}).flatMap((season: any) => Object.values(season.episodes || {}));
    return acc + episodes.reduce((sum: number, ep: any) => sum + (ep.progress?.watched || 0), 0);
  }, 0);
  const completed = history.filter((item) => {
    if (item.type === "movie") return (item.progress?.percentage || 0) >= 90;
    return Object.values(item.seasons || {}).some((season: any) =>
      Object.values(season.episodes || {}).some((ep: any) => (ep.progress?.percentage || 0) >= 90)
    );
  }).length;
  return { totalSeconds, completed, totalHistory: history.length };
};
