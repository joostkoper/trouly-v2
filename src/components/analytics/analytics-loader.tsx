'use client';

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

type ConsentPayload = {
  analytics?: boolean;
  marketing?: boolean;
  version?: number;
};

const CONSENT_COOKIE = 'trouly_consent';
// Require explicit GA4 Measurement ID via env; no default fallback
const GA_ID = process.env.NEXT_PUBLIC_GA_ID || '';
const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '';

declare global {
  interface Window {
    [key: string]: unknown;
    fbq?: ((...args: unknown[]) => void) & {
      queue?: unknown[];
      loaded?: boolean;
      version?: string;
    };
    _fbq?: Window['fbq'];
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(new RegExp('(^|; )' + name.replace(/([.$?*|{}()\[\]\\\/\+^])/g, '\\$1') + '=([^;]*)'));
  return m ? decodeURIComponent(m[2]) : null;
}

function getConsent(): ConsentPayload | null {
  try {
    const raw = readCookie(CONSENT_COOKIE);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object') return null;
    return obj as ConsentPayload;
  } catch {
    return null;
  }
}

function setGaDisabled(disabled: boolean) {
  if (!GA_ID || typeof window === 'undefined') return;
  // Google recommends toggling this global to disable tracking runtime
  window[`ga-disable-${GA_ID}`] = disabled;
}

function ensureGaLoaded() {
  if (!GA_ID || typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.gtag) return; // already loaded

  // Load gtag external script
  const existing = document.getElementById('ga-external');
  if (!existing) {
    const s = document.createElement('script');
    s.id = 'ga-external';
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
    document.head.appendChild(s);
  }

  // Init dataLayer + config
  const inline = document.getElementById('ga-inline');
  if (!inline) {
    const i = document.createElement('script');
    i.id = 'ga-inline';
    i.innerHTML = `
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);} 
      gtag('js', new Date());
      gtag('config', '${GA_ID}');
    `;
    document.head.appendChild(i);
  }
}

function ensureMetaPixelLoaded() {
  if (!META_PIXEL_ID || typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.fbq) return; // already loaded

  // Standard Meta Pixel snippet
  if (!window.fbq) {
    const fbq: NonNullable<Window['fbq']> = function (...args: unknown[]) {
      (fbq.queue = fbq.queue || []).push(args);
    };
    fbq.loaded = true;
    fbq.version = '2.0';
    window.fbq = fbq;
    window._fbq = fbq;
    const t = document.createElement('script');
    t.async = true;
    t.src = 'https://connect.facebook.net/en_US/fbevents.js';
    const s = document.getElementsByTagName('script')[0];
    s?.parentNode?.insertBefore(t, s);
  }
  window.fbq?.('init', META_PIXEL_ID);
  window.fbq?.('track', 'PageView');
}

export function AnalyticsLoader() {
  const pathname = usePathname();
  const search = useSearchParams();

  useEffect(() => {
    const apply = () => {
      const consent = getConsent();
      const analytics = !!consent?.analytics;
      const marketing = !!consent?.marketing;

      // Google Analytics
      setGaDisabled(!analytics);
      if (analytics) ensureGaLoaded();

      // Meta Pixel
      if (marketing) ensureMetaPixelLoaded();
    };

    // Apply on load, but defer to idle to avoid competing with initial render
    const scheduleApply = () => {
      try {
        if (typeof window.requestIdleCallback === 'function') {
          window.requestIdleCallback(apply, { timeout: 2000 });
        } else {
          setTimeout(apply, 1200);
        }
      } catch {
        setTimeout(apply, 1200);
      }
    };
    scheduleApply();

    // React to consent updates
    const handler = () => apply();
    window.addEventListener('trouly:consent-updated', handler as EventListener);
    return () => window.removeEventListener('trouly:consent-updated', handler as EventListener);
  }, []);

  // Track page views on route changes (only when GA is enabled and loaded)
  useEffect(() => {
    if (!GA_ID) return;
    const consent = getConsent();
    const analytics = !!consent?.analytics;
    if (!analytics) return;
    if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
    try {
      const url = pathname + (search?.toString() ? `?${search?.toString()}` : '');
      window.gtag('event', 'page_view', { page_location: url });
    } catch { /* noop */ }
  }, [pathname, search]);

  // Meta Pixel SPA page view tracking on route change
  useEffect(() => {
    if (!META_PIXEL_ID) return;
    const consent = getConsent();
    const marketing = !!consent?.marketing;
    if (!marketing) return;
    if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
    try {
      window.fbq('track', 'PageView');
    } catch { /* noop */ }
  }, [pathname, search]);

  return null;
}
