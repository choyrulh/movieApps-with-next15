"use client";

import {
  getPopularMovie,
  getSearchByGenre,
  getLatestMoviesByRegion,
} from "@/Service/fetchMovie";
import { logAccessAPI } from "@/Service/actionUser";
import { useAuth } from "@/context/AuthContext";
import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import LazyMount from "@/components/common/LazyMount";
import MovieRowSkeleton from "@/components/MovieRowSkeleton";

const GENRE_MAP: Record<string, string> = {
  Action: "28",
  Adventure: "12",
  Animation: "16",
  Comedy: "35",
  Crime: "80",
  Documentary: "99",
  Drama: "18",
  Family: "10751",
  Fantasy: "14",
  History: "36",
  Horror: "27",
  Music: "10402",
  Mystery: "9648",
  Romance: "10749",
  "Science Fiction": "878",
  "Sci-Fi": "878",
  Thriller: "53",
  War: "10752",
  Western: "37",
};

const Banner = dynamic(() => import("@/components/Banner"), { ssr: true });
const MovieRow = dynamic(() => import("@/components/MovieRow"), {
  loading: () => <MovieRowSkeleton />,
});
const HistoryTontonan = dynamic(() => import("@/Fragments/HistoryWatch"), {
  ssr: false,
  loading: () => <MovieRowSkeleton count={4} />,
});

const GenreSection = ({ genreName }: { genreName: string }) => {
  const genreId = GENRE_MAP[genreName] || GENRE_MAP[genreName.split(" ")[0]];

  const { data, isLoading } = useQuery({
    queryKey: ["movies", "genre", genreName],
    queryFn: () => getSearchByGenre(genreId, 1),
    enabled: !!genreId,
    staleTime: 30 * 60 * 1000,
  });

  if (isLoading) return <MovieRowSkeleton />;
  if (!data?.results?.length) return null;

  return (
    <MovieRow
      id={`genre-${genreId}`}
      title={`Karena Anda menyukai ${genreName}`}
      movies={data.results}
    />
  );
};

interface HomeClientProps {
  initialPopularMovies: any;
  initialTrending?: any;
}

export default function HomeClient({
  initialPopularMovies,
  initialTrending,
}: HomeClientProps) {
  const { user: userProfile, isLoadingUser } = useAuth();
  const [userRegion, setUserRegion] = useState("ID");

  const { data: popularMovies } = useQuery({
    queryKey: ["movie", "popular"],
    queryFn: () => getPopularMovie(1, {}),
    initialData: initialPopularMovies,
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });

  const { data: regionalMovies, isLoading: isRegLoading } = useQuery({
    queryKey: ["movie", "regional", userRegion],
    queryFn: () => getLatestMoviesByRegion(userRegion),
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    enabled: !!userRegion,
  });

  useEffect(() => {
    const cachedRegion = localStorage.getItem("userRegion");
    if (cachedRegion) {
      setUserRegion(cachedRegion);
      return;
    }

    fetch("https://ipapi.co/json/")
      .then((res) => res.json())
      .then((data) => {
        if (data?.country_code) {
          setUserRegion(data.country_code);
          localStorage.setItem("userRegion", data.country_code);
        }
      })
      .catch(() => setUserRegion("ID"));
  }, []);

  useEffect(() => {
    logAccessAPI().catch(() => {});
  }, []);

  const userGenres = useMemo(() => {
    return userProfile?.data?.preferences?.favoriteGenres?.slice(0, 3) || [];
  }, [userProfile]);

  const mainMovieSection = useMemo(() => {
    if (regionalMovies?.results?.length > 0) {
      return (
        <MovieRow
          id="regional-latest"
          title={`Film Terbaru di Negara Anda (${userRegion})`}
          movies={regionalMovies.results}
        />
      );
    }
    return (
      <MovieRow
        id="popular"
        title="Populer Saat Ini"
        movies={popularMovies || []}
      />
    );
  }, [regionalMovies, popularMovies, userRegion]);

  return (
    <main className="relative min-h-screen pb-20 overflow-x-hidden">
      <Banner type="movie" initialTrending={initialTrending} />

      <div className="-mt-10 relative z-20 md:-mt-0">
        <div className="container mx-auto py-4 max-w-[95.625vw]">
          <HistoryTontonan />
        </div>

        {/* Regional / Popular */}
        {isRegLoading ? <MovieRowSkeleton /> : mainMovieSection}

        {/* User Preference — lazy mount karena below the fold */}
        {!isLoadingUser && userGenres.length > 0 && (
          <LazyMount placeholderClassName="h-72 my-8">
            <div className="flex flex-col gap-2">
              {userGenres.map((genre: any) => (
                <GenreSection key={genre} genreName={genre} />
              ))}
            </div>
          </LazyMount>
        )}

        {/* Fallback */}
        {!isLoadingUser && userGenres.length === 0 && popularMovies && (
          <LazyMount placeholderClassName="h-72 my-8">
            <MovieRow
              id="top-rated"
              title="Rekomendasi Top Rated"
              movies={[...popularMovies].reverse()}
            />
          </LazyMount>
        )}
      </div>
    </main>
  );
}
