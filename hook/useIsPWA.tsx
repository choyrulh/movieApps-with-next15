'use client';

import { useState, useEffect } from 'react';

/**
 * Hook untuk mendeteksi apakah aplikasi sedang berjalan dalam mode PWA
 * (standalone / terinstal di home screen).
 *
 * Deteksi dilakukan via:
 * - CSS media query `display-mode: standalone` (Android/Chrome, desktop PWA)
 * - `navigator.standalone` (iOS Safari "Add to Home Screen")
 *
 * Mengembalikan `false` saat SSR / sebelum mount untuk menghindari
 * hydration mismatch.
 */
const useIsPWA = () => {
  const [isPWA, setIsPWA] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(display-mode: standalone)');

    const checkIsPWA = () => {
      const isStandaloneMedia =
        mediaQuery.matches ||
        window.matchMedia('(display-mode: window-controls-overlay)').matches;
      // iOS Safari menyimpan flag khusus di navigator.standalone
      const isIOSStandalone =
        'standalone' in window.navigator &&
        (window.navigator as { standalone?: boolean }).standalone === true;

      setIsPWA(isStandaloneMedia || isIOSStandalone);
    };

    checkIsPWA();

    // Re-check jika display-mode berubah (mis. setelah instalasi)
    mediaQuery.addEventListener('change', checkIsPWA);
    return () => mediaQuery.removeEventListener('change', checkIsPWA);
  }, []);

  return isPWA;
};

export default useIsPWA;
