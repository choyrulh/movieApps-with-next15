import { getPopularMovie, getTrending } from "@/Service/fetchMovie";
import HomeClient from "./HomeClient";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Slashverse Movies",
  description: "Slashverse Movies is a free movie streaming website.",
};

// Revalidate the SSR home payload every 30 minutes — keeps it cheap & fresh.
export const revalidate = 1800;

export default async function Home() {
  // Fetch di server supaya banner (LCP) bisa di-render di SSR dengan priority
  // → next/image emit <link rel="preload" as="image"> untuk backdrop pertama.
  const [popularMovies, trending] = await Promise.all([
    getPopularMovie(1, {}),
    getTrending("movie", "week"),
  ]);

  return (
    <>
      <HomeClient
        initialPopularMovies={popularMovies}
        initialTrending={trending?.results?.length ? trending : undefined}
      />
    </>
  );
}
