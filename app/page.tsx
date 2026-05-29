import { getPopularMovie } from "@/Service/fetchMovie";
import HomeClient from "./HomeClient";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Slashverse Movies",
  description: "Slashverse Movies is a free movie streaming website.",
};

// Revalidate the SSR home payload every 30 minutes — keeps it cheap & fresh.
export const revalidate = 1800;

export default async function Home() {
  const popularMovies = await getPopularMovie(1, {});

  return (
    <>
      <HomeClient initialPopularMovies={popularMovies} />
    </>
  );
}
