"use client";

import { useSyncExternalStore } from "react";

const BREAKPOINT = 768;

// Satu instance global: matchMedia + satu listener untuk SEMUA konsumen.
// Sebelumnya setiap komponen (100+ MovieCard) punya listener resize sendiri.
let mql: MediaQueryList | null = null;
let isMobileCache = false;
const listeners = new Set<() => void>();

function ensureInit() {
  if (mql || typeof window === "undefined") return;
  mql = window.matchMedia(`(max-width: ${BREAKPOINT - 1}px)`);
  isMobileCache = mql.matches;
  mql.addEventListener("change", (e) => {
    isMobileCache = e.matches;
    listeners.forEach((l) => l());
  });
}

function subscribe(callback: () => void) {
  ensureInit();
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function getSnapshot() {
  return isMobileCache;
}

function getServerSnapshot() {
  return false;
}

const useIsMobile = (): boolean =>
  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

export default useIsMobile;
