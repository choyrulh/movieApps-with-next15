"use server";

const api_key = process.env.TMDB_API_KEY;
const url = process.env.TMDB_BASE_URL || "https://api.themoviedb.org/3";
const SHORT_REVALIDATE = 5 * 60;
const MEDIUM_REVALIDATE = 60 * 60;
const LONG_REVALIDATE = 24 * 60 * 60;

const buildUrl = (
  endpoint: string,
  params: Record<string, string | number> = {},
) => {
  const urlObj = new URL(
    url.includes("http")
      ? `${url}${endpoint}`
      : `https://api.themoviedb.org/3${endpoint}`,
  );
  urlObj.searchParams.append("api_key", api_key || "");
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      urlObj.searchParams.append(key, String(value));
    }
  });
  return urlObj.toString();
};

const fetchApi = async (
  fullUrl: string,
  cacheOption: RequestCache = "default",
  revalidate = MEDIUM_REVALIDATE,
) => {
  try {
    const response = await fetch(fullUrl, {
      cache: cacheOption,
      next: cacheOption === "no-store" ? undefined : { revalidate },
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error("fetchApi error:", error);
    return null;
  }
};

// Search movie
export const getSearch = async (q: string) => {
  return fetchApi(buildUrl("/search/movie", { query: q, page: 1 }), "default", SHORT_REVALIDATE);
};

export const getSearchFilter = async (
  q: string,
  type: string,
  page: string,
) => {
  return fetchApi(buildUrl(`/search/${type}`, { query: q, page }), "default", SHORT_REVALIDATE);
};

// Search TV Show
export const getSearchShow = async (q: string) => {
  return fetchApi(buildUrl("/search/tv", { query: q, page: 1 }), "default", SHORT_REVALIDATE);
};

// API MOVIE
export const getNowPlaying = async () => {
  return fetchApi(buildUrl("/movie/now_playing", { page: 1 }), "default", MEDIUM_REVALIDATE);
};

export const getGenres = async () => {
  return fetchApi(buildUrl("/genre/movie/list", { language: "en" }), "default", LONG_REVALIDATE);
};

export const getPopularMovie = async (page: number, params = {}) => {
  const result = await fetchApi(
    buildUrl("/movie/popular", { page, ...params }),
    "default",
    MEDIUM_REVALIDATE,
  );
  return result?.results || result;
};

export const getTopRated = async () => {
  return fetchApi(buildUrl("/movie/top_rated", { page: 1 }), "default", MEDIUM_REVALIDATE);
};

export const getTrending = async (
  type: "movie" | "tv",
  timeWindow: "day" | "week",
) => {
  return fetchApi(buildUrl(`/trending/${type}/${timeWindow}`), "default", timeWindow === "day" ? SHORT_REVALIDATE : MEDIUM_REVALIDATE);
};

export const getDetailMovie = async (id: number, params = {}) => {
  try {
    const response = await fetch(buildUrl(`/movie/${id}`, params), {
      next: { revalidate: LONG_REVALIDATE },
    });
    if (!response.ok) throw new Error("Failed to fetch movie details");
    return await response.json();
  } catch (error) {
    throw new Error("Failed to fetch movie details");
  }
};

export const getDetailShow = async (id: number, params = {}) => {
  try {
    const response = await fetch(buildUrl(`/tv/${id}`, params), {
      next: { revalidate: LONG_REVALIDATE },
    });
    if (!response.ok) throw new Error("Failed to fetch show details");
    return await response.json();
  } catch (error) {
    throw new Error("Failed to fetch show details");
  }
};

export const getCastsDetailMovie = async (id: string) => {
  return fetchApi(buildUrl(`/movie/${id}/credits`), "default", LONG_REVALIDATE);
};

export const getCastsDetailShow = async (id: string) => {
  return fetchApi(buildUrl(`/tv/${id}/credits`), "default", LONG_REVALIDATE);
};

export const getTVEpisodes = async (id: string, seasonNumber: number) => {
  return fetchApi(
    buildUrl(`/tv/${id}/season/${seasonNumber}`, { language: "en-US" }),
    "default",
    LONG_REVALIDATE,
  );
};

export const getTVImages = async (id: string) => {
  return fetchApi(buildUrl(`/tv/${id}/images`));
};

export const getUpcoming = async () => {
  return fetchApi(buildUrl("/movie/upcoming", { page: 1 }), "default", MEDIUM_REVALIDATE);
};

// search by genre
export const getSearchByGenre = async (genreId: string, page: unknown) => {
  return fetchApi(
    buildUrl("/discover/movie", {
      with_genres: String(genreId),
      page: String(page),
    }),
  );
};

// get popular casts
export const getPopularCasts = async (page: string) => {
  return fetchApi(buildUrl("/person/popular", { page }), "default", MEDIUM_REVALIDATE);
};

// get detail cast
export const getDetailCasts = async (id: string) => {
  return fetchApi(buildUrl(`/person/${id}/credits`), "default", LONG_REVALIDATE);
};

export const getDetailPerson = async (id: string) => {
  return fetchApi(buildUrl(`/person/${id}`), "default", LONG_REVALIDATE);
};

export const getCreditPerson = async (id: string) => {
  return fetchApi(buildUrl(`/person/${id}/combined_credits`), "default", LONG_REVALIDATE);
};

export const getPlayerMovie = async (id: string) => {
  try {
    const response = await fetch(`https://vidlink.pro/movie/${id}`);
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error("getPlayerMovie error:", error);
    return null;
  }
};

export const getTrailerTV = async (id: string) => {
  return fetchApi(buildUrl(`/tv/${id}/videos`), "default", LONG_REVALIDATE);
};

export const getSimilarMovies = async (id: string, type: string) => {
  return fetchApi(buildUrl(`/${type}/${id}/similar`), "default", LONG_REVALIDATE);
};

export const getRecommendedMovies = async (id: string, type: string) => {
  return fetchApi(buildUrl(`/${type}/${id}/recommendations`), "default", LONG_REVALIDATE);
};

export const getUpcomingShow = async (
  type: "movie" | "tv",
  page: string,
  dateRange?: { start?: string; end?: string },
) => {
  try {
    const params: Record<string, string> = {
      region: "ID",
      sort_by: type === "movie" ? "release_date.desc" : "first_air_date.desc",
      with_original_language: "id",
      page: page,
    };

    if (type === "movie" && dateRange?.start && dateRange?.end) {
      params["primary_release_date.gte"] = dateRange.start;
      params["primary_release_date.lte"] = dateRange.end;
    }

    const response = await fetch(buildUrl(`/discover/${type}`, params), {
      next: { revalidate: MEDIUM_REVALIDATE },
    });
    if (!response.ok) throw new Error("Failed to fetch upcoming shows");
    return await response.json();
  } catch (error) {
    throw error;
  }
};

export const getFiltered = async (params: Record<string, any>) => {
  const { genre, type, sort, country, rating, year, page, lang } = params;
  const endpoint = type === "movie" ? "/discover/movie" : "/discover/tv";

  return fetchApi(
    buildUrl(endpoint, {
      with_original_language: lang || "",
      sort_by: `release_date.${sort}`,
      with_genres: genre || "",
      "vote_average.gte": rating || "",
      primary_release_year: year || "",
      page: page || 1,
    }),
    "default",
    SHORT_REVALIDATE,
  );
};

export const getSeasonDetails = async (
  showId: string,
  seasonNumber: string,
) => {
  return fetchApi(buildUrl(`/tv/${showId}/season/${seasonNumber}`), "default", LONG_REVALIDATE);
};

export const getReleaseMovieCurrentMonth = async (
  thisDate: string,
  country: string,
) => {
  try {
    const date = new Date();
    const formattedThisDate = date.toISOString().split("T")[0];
    const next30Days = new Date(date.setDate(date.getDate() + 30))
      .toISOString()
      .split("T")[0];

    let language =
      country === country.toLowerCase()
        ? `${country.toLowerCase()}-${country.toUpperCase()}`
        : country.toLowerCase();

    return fetchApi(
      buildUrl("/discover/movie", {
        region: country,
        sort_by: "release_date.desc",
        "primary_release_date.gte": formattedThisDate,
        "primary_release_date.lte": next30Days,
        with_release_type: "3|2",
        page: 1,
        language: language,
      }),
    );
  } catch (error) {
    console.error("Error fetching data:", error);
    return null;
  }
};

export const getAiringTodayShow = async () => {
  return fetchApi(buildUrl("/tv/airing_today"), "default", SHORT_REVALIDATE);
};

export const getOnTheAirShow = async () => {
  return fetchApi(buildUrl("/tv/on_the_air"), "default", MEDIUM_REVALIDATE);
};

export const getPopularShow = async () => {
  return fetchApi(buildUrl("/tv/popular"), "default", MEDIUM_REVALIDATE);
};

export const getTopRatedShow = async () => {
  return fetchApi(buildUrl("/tv/top_rated"), "default", MEDIUM_REVALIDATE);
};

export const getWatchProviders = async (
  type: "movie" | "tv" = "movie",
  watchRegion = "ID",
) => {
  const data = await fetchApi(
    buildUrl(`/watch/providers/${type}`, { watch_region: watchRegion }),
    "default",
    LONG_REVALIDATE,
  );

  return {
    ...data,
    results: Array.isArray(data?.results)
      ? data.results.sort((a: any, b: any) => a.display_priority - b.display_priority)
      : [],
  };
};

export const getDiscoverByProvider = async ({
  type = "movie",
  providerId,
  watchRegion = "ID",
  page = 1,
  sort = "popularity.desc",
}: {
  type?: "movie" | "tv";
  providerId: string | number;
  watchRegion?: string;
  page?: string | number;
  sort?: string;
}) => {
  const endpoint = type === "movie" ? "/discover/movie" : "/discover/tv";
  return fetchApi(
    buildUrl(endpoint, {
      watch_region: watchRegion,
      with_watch_providers: providerId,
      sort_by: sort,
      page,
      include_adult: "false",
    }),
    "default",
    MEDIUM_REVALIDATE,
  );
};

export const getLatestMoviesByRegion = async (region: string = "ID") => {
  const today = new Date().toISOString().split("T")[0];
  return fetchApi(
    buildUrl("/discover/movie", {
      with_origin_country: region,
      region: region,
      sort_by: "primary_release_date.desc",
      "release_date.lte": today,
    }),
  );
};

export const getLatestTvByRegion = async (region: string = "ID") => {
  const today = new Date().toISOString().split("T")[0];
  return fetchApi(
    buildUrl("/discover/tv", {
      with_origin_country: region,
      sort_by: "first_air_date.desc",
      "first_air_date.lte": today,
    }),
  );
};
