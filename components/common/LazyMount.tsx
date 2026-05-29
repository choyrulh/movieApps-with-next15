"use client";

import {
  ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

interface LazyMountProps {
  /** Distance in px before viewport at which to mount children */
  rootMargin?: string;
  /** Placeholder height to avoid CLS while content not yet mounted */
  placeholderClassName?: string;
  children: ReactNode;
}

/**
 * Mount children only when the placeholder enters the viewport (or near it).
 * Keeps initial JS work small for below-the-fold sections.
 */
const LazyMount = ({
  rootMargin = "400px",
  placeholderClassName = "h-64",
  children,
}: LazyMountProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [shouldRender, setShouldRender] = useState(false);

  useEffect(() => {
    if (shouldRender) return;
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      setShouldRender(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldRender(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin, shouldRender]);

  if (shouldRender) return <>{children}</>;
  return <div ref={ref} className={placeholderClassName} aria-hidden />;
};

export default LazyMount;
