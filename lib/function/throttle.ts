/**
 * Lightweight throttle. Calls fn at most once per `wait` ms.
 * Always invokes the trailing call to ensure final value is captured.
 */
export function throttle<T extends (...args: any[]) => void>(
  fn: T,
  wait: number,
): T & { cancel: () => void; flush: () => void } {
  let lastCall = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastArgs: Parameters<T> | null = null;

  const invoke = () => {
    lastCall = Date.now();
    if (lastArgs) fn(...lastArgs);
    lastArgs = null;
    timer = null;
  };

  const throttled = ((...args: Parameters<T>) => {
    const now = Date.now();
    const remaining = wait - (now - lastCall);
    lastArgs = args;

    if (remaining <= 0) {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      invoke();
    } else if (!timer) {
      timer = setTimeout(invoke, remaining);
    }
  }) as T & { cancel: () => void; flush: () => void };

  throttled.cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    lastArgs = null;
    lastCall = 0;
  };

  throttled.flush = () => {
    if (timer) {
      clearTimeout(timer);
      invoke();
    }
  };

  return throttled;
}
