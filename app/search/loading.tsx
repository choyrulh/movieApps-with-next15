import MovieRowSkeleton from "@/components/MovieRowSkeleton";

export default function Loading() {
  return (
    <div className="min-h-screen pt-4 pb-20">
      <div className="container mx-auto px-4 mb-8">
        <div className="h-8 w-64 bg-zinc-800/80 rounded-lg animate-pulse" />
      </div>
      <MovieRowSkeleton />
      <MovieRowSkeleton />
    </div>
  );
}
