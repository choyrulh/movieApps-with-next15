"use client";

import { Metadata } from "@/app/Metadata";
import { ImageWithFallback } from "@/components/common/ImageWithFallback";
import { getDiscoverByProvider, getWatchProviders } from "@/Service/fetchMovie";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Film, MonitorPlay, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

type Provider = {
  provider_id: number;
  provider_name: string;
  logo_path: string;
  display_priority: number;
};

const REGIONS = ["ID", "US", "KR", "JP", "GB", "SG"];
const SORT_OPTIONS = [
  { value: "popularity.desc", label: "Popular" },
  { value: "release_date.desc", label: "Rilis Terbaru" },
  { value: "vote_average.desc", label: "Rating Tertinggi" },
  { value: "vote_count.desc", label: "Paling Banyak Dinilai" },
];

export default function ProviderPage() {
  const [type, setType] = useState<"movie" | "tv">("movie");
  const [region, setRegion] = useState("ID");
  const [sort, setSort] = useState("popularity.desc");
  const [search, setSearch] = useState("");
  const [selectedProviderId, setSelectedProviderId] = useState<number | null>(null);
  const [page, setPage] = useState(1);

  const { data: providerData, isLoading: isLoadingProviders } = useQuery({
    queryKey: ["watch-providers", type, region],
    queryFn: () => getWatchProviders(type, region),
    staleTime: 24 * 60 * 60 * 1000,
  });

  const providers: Provider[] = useMemo(
    () => providerData?.results || [],
    [providerData],
  );
  const selectedProvider = providers.find(
    (provider) => provider.provider_id === selectedProviderId,
  ) || providers[0];

  const activeProviderId = selectedProviderId || selectedProvider?.provider_id;

  const filteredProviders = useMemo(() => {
    return providers.filter((provider) =>
      provider.provider_name.toLowerCase().includes(search.toLowerCase()),
    );
  }, [providers, search]);

  const popularProviders = useMemo(() => {
    const preferred = [8, 9, 337, 119, 350, 2, 384, 531, 15, 283, 11, 386];
    const matched = preferred
      .map((id) => providers.find((provider) => provider.provider_id === id))
      .filter(Boolean) as Provider[];
    return matched.length ? matched : providers.slice(0, 12);
  }, [providers]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["provider-discover", type, region, activeProviderId, sort, page],
    queryFn: () =>
      getDiscoverByProvider({
        type,
        providerId: activeProviderId as number,
        watchRegion: region,
        sort,
        page,
      }),
    enabled: !!activeProviderId,
    staleTime: 60 * 60 * 1000,
  });

  const results = data?.results || [];
  const totalPages = Math.min(data?.total_pages || 1, 500);

  const selectProvider = (providerId: number) => {
    setSelectedProviderId(providerId);
    setPage(1);
  };

  return (
    <>
      <Metadata
        seoTitle="Provider Streaming - SlashVerse"
        seoDescription="Temukan film dan serial berdasarkan provider streaming seperti Netflix, Prime Video, Disney+, dan lainnya."
        seoKeywords="provider streaming, netflix, prime video, disney, tmdb, movie provider"
      />

      <main className="min-h-screen bg-[#070707] px-4 pb-16 pt-24 text-white sm:px-6 lg:px-10">
        <section className="mx-auto max-w-7xl">
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-green-500/15 via-zinc-950 to-blue-500/10 p-5 shadow-2xl sm:p-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-green-400/20 bg-green-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-green-300">
                  <MonitorPlay className="h-4 w-4" /> Watch Provider
                </p>
                <h1 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
                  Jelajahi Streaming Provider
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
                  Pilih Netflix, Prime Video, Disney+, dan provider lain yang tersedia di TMDB, lalu lihat katalog movie atau drama/TV yang sudah rilis di region pilihan.
                </p>
              </div>

              <div className="grid gap-2 sm:grid-cols-3 lg:min-w-[460px]">
                <SegmentedControl
                  value={type}
                  options={[
                    { value: "movie", label: "Movie" },
                    { value: "tv", label: "Drama/TV" },
                  ]}
                  onChange={(value) => {
                    setType(value as "movie" | "tv");
                    setSelectedProviderId(null);
                    setPage(1);
                  }}
                />
                <Select value={region} onChange={setRegion} options={REGIONS} />
                <Select
                  value={sort}
                  onChange={(value) => {
                    setSort(value);
                    setPage(1);
                  }}
                  options={SORT_OPTIONS.map((item) => item.value)}
                  labels={Object.fromEntries(SORT_OPTIONS.map((item) => [item.value, item.label]))}
                />
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
            <aside className="rounded-3xl border border-white/10 bg-zinc-950/80 p-4 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-hidden">
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Cari provider..."
                  className="w-full rounded-2xl border border-white/10 bg-black/30 py-3 pl-10 pr-3 text-sm outline-none focus:border-green-500"
                />
              </div>

              <div className="mb-4">
                <h2 className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-zinc-500">
                  Provider Populer
                </h2>
                <div className="grid grid-cols-4 gap-2">
                  {popularProviders.map((provider) => (
                    <ProviderLogoButton
                      key={provider.provider_id}
                      provider={provider}
                      active={activeProviderId === provider.provider_id}
                      onClick={() => selectProvider(provider.provider_id)}
                    />
                  ))}
                </div>
              </div>

              <div className="border-t border-white/10 pt-4 lg:max-h-[48vh] lg:overflow-y-auto lg:pr-1">
                <h2 className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-zinc-500">
                  Semua Provider
                </h2>
                {isLoadingProviders ? (
                  <div className="space-y-2">
                    {[1, 2, 3, 4, 5].map((item) => (
                      <div key={item} className="h-12 animate-pulse rounded-xl bg-white/5" />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {filteredProviders.map((provider) => (
                      <button
                        key={provider.provider_id}
                        onClick={() => selectProvider(provider.provider_id)}
                        className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-sm transition ${
                          activeProviderId === provider.provider_id
                            ? "bg-green-500/15 text-green-200 ring-1 ring-green-500/30"
                            : "text-zinc-300 hover:bg-white/5 hover:text-white"
                        }`}
                      >
                        <ProviderLogo provider={provider} size="small" />
                        <span className="truncate">{provider.provider_name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </aside>

            <section className="min-w-0">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-sm text-zinc-500">Menampilkan katalog</p>
                  <h2 className="text-2xl font-bold text-white">
                    {selectedProvider?.provider_name || "Provider"} · {type === "movie" ? "Movie" : "Drama/TV"}
                  </h2>
                </div>
                <p className="text-sm text-zinc-500">
                  Region {region} · Page {page} dari {totalPages}
                </p>
              </div>

              {isLoading || isFetching ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                  {Array.from({ length: 18 }).map((_, index) => (
                    <div key={index} className="aspect-[2/3] animate-pulse rounded-2xl bg-white/5" />
                  ))}
                </div>
              ) : results.length ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                  {results.map((item: any) => (
                    <ProviderMediaCard key={item.id} item={item} type={type} />
                  ))}
                </div>
              ) : (
                <div className="rounded-3xl border border-white/10 bg-zinc-950 p-10 text-center text-zinc-400">
                  Tidak ada hasil untuk provider dan region ini.
                </div>
              )}

              <div className="mt-8 flex items-center justify-center gap-3">
                <button
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page <= 1}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-sm text-zinc-300 disabled:cursor-not-allowed disabled:opacity-40 hover:border-green-500/40"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>
                <button
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  disabled={page >= totalPages}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-sm text-zinc-300 disabled:cursor-not-allowed disabled:opacity-40 hover:border-green-500/40"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          </div>
        </section>
      </main>
    </>
  );
}

const ProviderLogo = ({ provider, size = "normal" }: { provider: Provider; size?: "small" | "normal" }) => (
  <div className={`${size === "small" ? "h-8 w-8" : "h-12 w-12"} relative overflow-hidden rounded-xl bg-white/10`}>
    <ImageWithFallback
      src={provider.logo_path ? `https://image.tmdb.org/t/p/w200${provider.logo_path}` : ""}
      alt={provider.provider_name}
      fill
      sizes={size === "small" ? "32px" : "48px"}
      className="object-cover"
      fallbackText=""
    />
  </div>
);

const ProviderLogoButton = ({ provider, active, onClick }: { provider: Provider; active: boolean; onClick: () => void }) => (
  <button
    onClick={onClick}
    title={provider.provider_name}
    className={`rounded-2xl p-2 transition ${
      active ? "bg-green-500/20 ring-1 ring-green-500/40" : "bg-white/5 hover:bg-white/10"
    }`}
  >
    <ProviderLogo provider={provider} />
  </button>
);

const ProviderMediaCard = ({ item, type }: { item: any; type: "movie" | "tv" }) => {
  const title = item.title || item.name || "Untitled";
  const releaseDate = item.release_date || item.first_air_date;
  const year = releaseDate ? new Date(releaseDate).getFullYear() : "TBA";

  return (
    <Link
      href={`/${type}/${item.id}`}
      prefetch={false}
      className="group overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 transition hover:-translate-y-1 hover:border-green-500/30"
    >
      <div className="relative aspect-[2/3] bg-zinc-900">
        <ImageWithFallback
          src={item.poster_path ? `https://image.tmdb.org/t/p/w342${item.poster_path}` : ""}
          alt={title}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1280px) 20vw, 180px"
          className="object-cover transition duration-300 group-hover:scale-105"
          fallbackText="No Poster"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/10 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-3">
          <h3 className="line-clamp-2 text-sm font-bold text-white">{title}</h3>
          <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
            <span>{year}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2 py-1 text-yellow-300">
              <Film className="h-3 w-3" /> {item.vote_average ? Number(item.vote_average).toFixed(1) : "-"}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
};

const SegmentedControl = ({
  value,
  options,
  onChange,
}: {
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) => (
  <div className="grid grid-cols-2 rounded-2xl border border-white/10 bg-black/30 p-1">
    {options.map((option: any) => (
      <button
        key={option.value}
        onClick={() => onChange(option.value)}
        className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
          value === option.value ? "bg-green-600 text-white" : "text-zinc-400 hover:text-white"
        }`}
      >
        {option.label}
      </button>
    ))}
  </div>
);

const Select = ({
  value,
  onChange,
  options,
  labels = {},
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  labels?: Record<string, string>;
}) => (
  <select
    value={value}
    onChange={(event) => onChange(event.target.value)}
    className="rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-sm font-semibold text-white outline-none focus:border-green-500"
  >
    {options.map((option: string) => (
      <option key={option} value={option}>
        {labels[option] || option}
      </option>
    ))}
  </select>
);
