"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { motion, MotionConfig } from "framer-motion";
import {
  Search,
  SlidersHorizontal,
  Home,
  BookmarkPlus,
  User,
} from "lucide-react";
import useIsMobile from "@/hook/useIsMobile";
import { useAuth } from "@/context/AuthContext";
import { useWatchlistStore } from "@/store/useWatchListStore";
import { throttle } from "@/lib/function/throttle";

// Ambang batas (px) agar scroll kecil tidak memicu hide/show
const SCROLL_DELTA = 6;
// Jarak minimum dari atas sebelum nav boleh disembunyikan
const HIDE_OFFSET = 80;

// Spring untuk "drop" cair yang mengalir antar item
const LIQUID_SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

const BottomNav = () => {
  const isMobile = useIsMobile();
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();
  const { watchlist } = useWatchlistStore();
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);

  const totalWatchlist = watchlist.length;

  // Sembunyikan di rute tertentu (login/register, dashboard, watch)
  const isHiddenRoute =
    ["/login", "/register"].includes(pathname) ||
    pathname.startsWith("/dashboard") ||
    pathname.endsWith("/watch");

  const shouldShow = isMobile && !isHiddenRoute;

  // Beri ruang konten agar tidak tertutup nav (hanya saat nav tampil)
  useEffect(() => {
    document.body.classList.toggle("has-bottom-nav", shouldShow);
    return () => document.body.classList.remove("has-bottom-nav");
  }, [shouldShow]);

  // Sembunyikan saat scroll ke bawah, tampilkan lagi saat scroll ke atas
  useEffect(() => {
    if (!shouldShow) return;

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
  }, [pathname, shouldShow]);

  if (!shouldShow) return null;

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
    <MotionConfig reducedMotion="user">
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
        className="fixed bottom-0 left-0 right-0 z-[100] flex justify-center px-4 pointer-events-none"
        style={{
          paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))",
        }}
      >
        <div className="liquid-glass pointer-events-auto relative rounded-full px-3 pt-2 pb-1.5 shadow-2xl shadow-black/60">
          {/* Cahaya ambient di dalam kaca (diklip bulat, tidak memotong orb Home) */}
          <div
            className="absolute inset-0 rounded-full overflow-hidden"
            aria-hidden="true"
          >
            <span className="liquid-orb liquid-orb-a" />
            <span className="liquid-orb liquid-orb-b" />
          </div>

          <div className="relative z-10 flex items-end gap-1">
            {menus.map((menu) => {
              const Icon = menu.icon;
              const active = isActive(menu.path);

              // Tombol Home di tengah: orb kaca yang terangkat
              if (menu.isCenter) {
                return (
                  <Link
                    key={menu.title}
                    href={menu.path}
                    scroll={false}
                    onClick={() => window.scrollTo(0, 0)}
                    className="relative flex flex-col items-center justify-center -mt-5 z-20"
                    aria-label={menu.title}
                  >
                    <motion.span
                      whileTap={{ scale: 0.88 }}
                      className="relative flex items-center justify-center w-16 h-16"
                    >
                      {/* Lapisan kaca di bawah drop */}
                      <span className="liquid-glass-button absolute inset-0 rounded-full" />
                      {active && (
                        <motion.span
                          layoutId="liquid-drop"
                          className="liquid-glass-active absolute inset-0 rounded-full"
                          transition={LIQUID_SPRING}
                        />
                      )}
                      <Icon
                        className={`relative z-10 w-7 h-7 transition-colors duration-300 ${
                          active ? "text-green-300" : "text-gray-200"
                        }`}
                        strokeWidth={active ? 2.4 : 2}
                      />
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
                    className="relative flex items-center justify-center w-11 h-8"
                  >
                    {active && (
                      <motion.span
                        layoutId="liquid-drop"
                        className="liquid-glass-active absolute inset-0 rounded-full"
                        transition={LIQUID_SPRING}
                      />
                    )}
                    <Icon
                      className={`relative z-10 w-5 h-5 transition-colors duration-300 ${
                        active ? "text-green-300" : "text-gray-300"
                      }`}
                      strokeWidth={active ? 2.4 : 2}
                    />
                    {/* Badge jumlah watchlist */}
                    {menu.badge !== undefined && menu.badge > 0 && (
                      <span className="absolute -top-1 -right-1 z-20 w-4 h-4 text-[9px] bg-red-600 rounded-full flex items-center justify-center text-white font-bold ring-2 ring-black/40 pointer-events-none">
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
        </div>
      </motion.nav>
    </MotionConfig>
  );
};

export default BottomNav;
