// Tiny Real User Monitoring collector: LCP, CLS, INP and TTFB.
// Values are sent once with sendBeacon on page hide to /api/vitals, where the
// backend writes a single structured "rum" log line. No third-party script.

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

interface RumMetrics {
  lcp?: number;
  cls?: number;
  inp?: number;
  ttfb?: number;
}

export function initRum() {
  if (typeof window === 'undefined' || !('PerformanceObserver' in window)) return;

  const metrics: RumMetrics = {};
  let cls = 0;
  let inp = 0;
  let sent = false;

  const observe = (type: string, cb: (entry: any) => void) => {
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) cb(entry);
      });
      observer.observe({ type, buffered: true } as PerformanceObserverInit);
    } catch {
      // Unsupported entry type in this browser; ignore.
    }
  };

  observe('largest-contentful-paint', (entry) => {
    metrics.lcp = Math.round(entry.startTime);
  });

  observe('layout-shift', (entry) => {
    if (!entry.hadRecentInput) cls += entry.value;
  });

  observe('event', (entry) => {
    if (entry.interactionId && entry.duration > inp) {
      inp = entry.duration;
    }
  });

  const send = () => {
    if (sent) return;
    sent = true;
    metrics.cls = Math.round(cls * 1000) / 1000;
    if (inp > 0) metrics.inp = Math.round(inp);

    const nav = performance.getEntriesByType('navigation')[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (nav) metrics.ttfb = Math.round(nav.responseStart);

    const payload = JSON.stringify({
      ...metrics,
      path: location.pathname,
      connection: (navigator as any).connection?.effectiveType ?? 'unknown',
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      ts: new Date().toISOString(),
    });

    try {
      navigator.sendBeacon(`${API_BASE}/api/vitals`, payload);
    } catch {
      // Telemetry must never affect the game.
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') send();
  });
  window.addEventListener('pagehide', send);
}
