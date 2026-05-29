"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { getHistoryWatchUser } from "@/Service/fetchUser";

/**
 * Lightweight hook that returns a Map of contentId -> progressPercentage,
 * sourced from authenticated API (first page only) or localStorage for guests.
 *
 * Designed for use in cards to display a "Continue %" badge without forcing
 * each card to fetch its own progress.
 */
export function useWatchProgressMap(): Map<number, number> {
  const { isAuthenticated } = useAuth();
  const [localTick, setLocalTick] = useState(0);

  // Auth: fetch first page of history (cheap and most relevant)
  const { data } = useQuery({
    queryKey: ["watchHistoryFirstPage"],
    queryFn: () => getHistoryWatchUser(1),
    enabled: !!isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });

  // Guest: re-read localStorage when storage event fires
  useEffect(() => {
    if (isAuthenticated) return;
    if (typeof window === "undefined") return;

    const handler = (e: StorageEvent) => {
      if (e.key === "watchHistory") setLocalTick((t) => t + 1);
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, [isAuthenticated]);

  return useMemo(() => {
    const map = new Map<number, number>();

    if (isAuthenticated && data?.history?.length) {
      for (const item of data.history) {
        const id = Number(item.contentId);
        if (!id) continue;
        const pct = parseFloat(item.progressPercentage) || 0;
        // Keep highest percentage seen for an id (TV: across episodes)
        const prev = map.get(id) ?? 0;
        if (pct > prev) map.set(id, pct);
      }
      return map;
    }

    if (!isAuthenticated && typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("watchHistory");
        if (!raw) return map;
        const parsed = JSON.parse(raw);
        for (const key of Object.keys(parsed)) {
          const item = parsed[key];
          const id = Number(item?.contentId ?? item?.id ?? key);
          if (!id) continue;

          if (item?.type === "tv" && item?.seasons) {
            // pick highest percentage across episodes
            let highest = 0;
            for (const seasonKey of Object.keys(item.seasons)) {
              const season = item.seasons[seasonKey];
              for (const epKey of Object.keys(season?.episodes || {})) {
                const ep = season.episodes[epKey];
                const p = ep?.progress?.percentage || 0;
                if (p > highest) highest = p;
              }
            }
            if (highest > 0) map.set(id, highest);
          } else {
            const p = item?.progress?.percentage || 0;
            if (p > 0) map.set(id, p);
          }
        }
      } catch {
        /* ignore */
      }
    }
    return map;
  }, [isAuthenticated, data, localTick]);
}
