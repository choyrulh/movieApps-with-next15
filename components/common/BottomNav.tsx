"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Search,
  SlidersHorizontal,
  Home,
  BookmarkPlus,
  User,
} from "lucide-react";
import useIsPWA from "@/hook/useIsPWA";
import { useAuth } from "@/context/AuthContext";
import { useWatchlistStore } from "@/store/useWatchListStore";
import { throttle } from "@/lib/function/throttle";

// Ambang batas (px) agar scroll kecil tidak memicu hide/show
const SCROLL_DELTA = 6;
// Jarak minimum dari atas sebelum nav boleh disembunyikan
const HIDE_OFFSET = 80;

const BottomNav = () => {
  const isPWA = useIsPWA();
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();
  const { watchlist } = useWatchlistStore();
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);

  const totalWatchlist = watchlist.length;

  // Tambahkan class ke <body> agar konten tidak tertutup bottom nav
  useEffect(() => {
    if (isPWA) {
      document.body.classList.add("pwa-mode");
    } else {
      document.body.classList.remove("pwa-mode");
    }
    return () => document.body.classList.remove("pwa-mode");
  }, [isPWA]);

  // Sembunyikan saat scroll ke bawah, tampilkan lagi saat scroll ke atas
  useEffect(() => {
    const handleScroll = throttle(() => {
      const currentScrollY = window.scrollY;
      const delta = currentScrollY - lastScrollY.current;

      // Abaikan pergerakan kecil (anti-jitter)
      if (Math.abs(delta) < SCROLL_DELTA) return;

      if (currentScrollY <= HIDE_OFFSET) {
        // Dekat bagian atas halaman: selalu tampilkan
        setIsVisible(true);
      } else if (delta > 0) {
        setIsVisible(false); // scroll ke bawah
      } else {
        setIsVisible(true); // scroll ke atas
      }

      lastScrollY.current = currentScrollY;
    }, 100);

    // Reset posisi referensi saat berpindah halaman
    lastScrollY.current = window.scrollY;
    setIsVisible(true);

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      handleScroll.cancel();
      window.removeEventListener("scroll", handleScroll);
    };
  }, [pathname]);

  // Sembunyikan di rute tertentu (mengikuti logika navbar atas)
  const isHiddenRoute =
    ["/login", "/register"].includes(pathname) ||
    pathname.startsWith("/dashboard") ||
    pathname.endsWith("/watch");

  if (!isPWA || isHiddenRoute) return null;

  const menus = [
    { title: "Search", path: "/search", icon: Search },
    { title: "Filter", path: "/filter", icon: SlidersHorizontal },
    { title: "Home", path: "/", icon: Home, isCenter: true },
    {
      title: "Watchlist",
      path: "/watch-list",
      icon: BookmarkPlus,
      badge: totalWatchlist,
    },
    {
      title: "Profile",
      path: isAuthenticated ? "/dashboard" : "/login",
      icon: User,
    },
  ];

  const isActive = (path: string) => {
    if (path === "/") return pathname === "/";
    return pathname.startsWith(path);
  };

  return (
    <motion.nav
      aria-label="Bottom navigation"
      initial={false}
      animate={{
        y: isVisible ? 0 : "140%",
        opacity: isVisible ? 1 : 0,
      }}
      transition={{
        type: "spring",
        stiffness: 300,
        damping: 30,
        mass: 0.8,
      }}
      className="fixed bottom-0 left-0 right-0 z-[100] flex justify-center pointer-events-none"
      style={{
        paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))",
      }}
    >
      <div className="liquid-glass pointer-events-auto flex items-end gap-1 px-3 py-2 rounded-full">
        {menus.map((menu) => {
          const Icon = menu.icon;
          const active = isActive(menu.path);

          // Tombol Home di tengah: lebih besar & sedikit terangkat
          if (menu.isCenter) {
            return (
              <Link
                key={menu.title}
                href={menu.path}
                scroll={false}
                onClick={() => window.scrollTo(0, 0)}
                className="relative flex flex-col items-center justify-center -mt-5"
                aria-label={menu.title}
              >
                <motion.span
                  whileTap={{ scale: 0.88 }}
                  className={`liquid-glass-button flex items-center justify-center w-14 h-14 rounded-full transition-colors duration-300 ${
                    active
                      ? "text-green-400 liquid-glass-active"
                      : "text-gray-200"
                  }`}
                >
                  <Icon className="w-6 h-6" strokeWidth={active ? 2.4 : 2} />
                </motion.span>
                <span
                  className={`text-[10px] mt-1 font-medium transition-colors duration-300 ${
                    active ? "text-green-400" : "text-gray-400"
                  }`}
                >
                  {menu.title}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={menu.title}
              href={menu.path}
              scroll={false}
              onClick={() => window.scrollTo(0, 0)}
              className="relative flex flex-col items-center justify-center w-14 py-1"
              aria-label={menu.title}
            >
              <motion.span
                whileTap={{ scale: 0.85 }}
                className={`relative flex items-center justify-center w-11 h-8 rounded-full transition-all duration-300 ${
                  active
                    ? "liquid-glass-active text-green-400"
                    : "text-gray-300"
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 2} />
                {/* Badge jumlah watchlist */}
                {menu.badge !== undefined && menu.badge > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 text-[9px] bg-red-600 rounded-full flex items-center justify-center text-white font-bold ring-1 ring-black/50 pointer-events-none">
                    {menu.badge > 9 ? "9+" : menu.badge}
                  </span>
                )}
              </motion.span>
              <span
                className={`text-[10px] mt-0.5 font-medium transition-colors duration-300 ${
                  active ? "text-green-400" : "text-gray-400"
                }`}
              >
                {menu.title}
              </span>
            </Link>
          );
        })}
      </div>
    </motion.nav>
  );
};

export default BottomNav;
