type Gtag = (...args: unknown[]) => void;

export function trackEvent(name: string, params?: Record<string, unknown>) {
  try {
    if (typeof window === 'undefined') return;
    const gaId = process.env.NEXT_PUBLIC_GA_ID || '';
    if (!gaId) return;
    // Respect consent by checking GA disable flag
    const win = window as Window & Record<string, unknown> & { gtag?: Gtag };
    if (win[`ga-disable-${gaId}`]) return;
    const gtag = win.gtag;
    if (typeof gtag !== 'function') return;
    if (process.env.NODE_ENV !== 'production') {
      // Light debug in dev only
      console.info('[GA event]', name, params || {});
    }
    gtag('event', name, params || {});
  } catch {
    // no-op
  }
}
