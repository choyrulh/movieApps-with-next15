export default function Loading() {
  return (
    <div className="min-h-screen pt-8 pb-20">
      <div className="container mx-auto px-4">
        {/* Hero/banner skeleton */}
        <div className="flex flex-col md:flex-row gap-6 mb-8">
          <div className="w-full md:w-72 aspect-[2/3] bg-zinc-800/80 rounded-xl animate-pulse" />
          <div className="flex-1 space-y-4">
            <div className="h-10 w-3/4 bg-zinc-800/80 rounded-lg animate-pulse" />
            <div className="flex gap-2">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-6 w-16 bg-zinc-800/80 rounded-full animate-pulse"
                />
              ))}
            </div>
            <div className="space-y-2">
              <div className="h-4 w-full bg-zinc-800/80 rounded animate-pulse" />
              <div className="h-4 w-5/6 bg-zinc-800/80 rounded animate-pulse" />
              <div className="h-4 w-4/6 bg-zinc-800/80 rounded animate-pulse" />
            </div>
          </div>
        </div>

        {/* Cast grid skeleton */}
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 mb-8">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="aspect-[2/3] bg-zinc-800/80 rounded-lg animate-pulse"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
