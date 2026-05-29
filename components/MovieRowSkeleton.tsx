/**
 * Skeleton matching the layout of MovieRow (title + horizontal scroll of cards).
 * Prevents CLS while data is loading.
 */
const MovieRowSkeleton = ({ count = 6 }: { count?: number }) => {
  return (
    <div className="relative space-y-3 my-8">
      {/* Title skeleton */}
      <div className="px-4 md:px-12">
        <div className="h-7 md:h-8 w-48 md:w-64 bg-zinc-800/80 rounded-lg animate-pulse" />
      </div>

      <div className="relative px-4 md:px-12">
        <div className="flex items-center gap-2 md:gap-4 overflow-hidden py-4">
          {[...Array(count)].map((_, i) => (
            <div
              key={i}
              className="relative w-[150px] sm:w-[180px] md:w-[230px] aspect-[2/3] flex-shrink-0 rounded-xl overflow-hidden bg-zinc-900"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-zinc-900 via-zinc-800 to-zinc-900 bg-[length:200%_100%] animate-shimmer" />
              <div className="absolute bottom-0 left-0 right-0 p-3 space-y-2">
                <div className="h-4 w-3/4 bg-zinc-700/60 rounded animate-pulse" />
                <div className="h-3 w-1/2 bg-zinc-700/60 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MovieRowSkeleton;
