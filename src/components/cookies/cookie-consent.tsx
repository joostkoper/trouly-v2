'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';

type ConsentPrefs = {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  timestamp: string;
  version: number;
};

const CONSENT_COOKIE = 'trouly_consent';
const CONSENT_VERSION = 1;

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(new RegExp('(^|; )' + name.replace(/([.$?*|{}()\[\]\\\/\+^])/g, '\\$1') + '=([^;]*)'));
  return m ? decodeURIComponent(m[2]) : null;
}

function writeCookie(name: string, value: string, days = 365) {
  if (typeof document === 'undefined') return;
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function getStoredConsent(): ConsentPrefs | null {
  try {
    const raw = readCookie(CONSENT_COOKIE);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object') return null;
    if (obj.version !== CONSENT_VERSION) return null;
    return {
      necessary: true,
      analytics: !!obj.analytics,
      marketing: !!obj.marketing,
      timestamp: typeof obj.timestamp === 'string' ? obj.timestamp : new Date().toISOString(),
      version: CONSENT_VERSION,
    };
  } catch {
    return null;
  }
}

function storeConsent(prefs: ConsentPrefs) {
  const payload = {
    analytics: !!prefs.analytics,
    marketing: !!prefs.marketing,
    timestamp: prefs.timestamp,
    version: CONSENT_VERSION,
  };
  writeCookie(CONSENT_COOKIE, JSON.stringify(payload));
  try { localStorage.setItem(CONSENT_COOKIE, JSON.stringify(payload)); } catch {}
  // Broadcast a custom event so analytics loaders can react
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('trouly:consent-updated', { detail: payload }));
  }
}

export function CookieConsent() {
  const [prefs, setPrefs] = useState<ConsentPrefs | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [showModal, setShowModal] = useState(false);

  // Hydrate from cookie on mount
  useEffect(() => {
    const existing = getStoredConsent();
    if (existing) {
      setPrefs(existing);
      setShowBanner(false);
    } else {
      setShowBanner(true);
    }

    // Allow opening settings from anywhere
    const open = () => setShowModal(true);
    window.addEventListener('trouly:open-cookie-settings', open as EventListener);
    return () => window.removeEventListener('trouly:open-cookie-settings', open as EventListener);
  }, []);

  const acceptAll = useCallback(() => {
    const next: ConsentPrefs = { necessary: true, analytics: true, marketing: true, timestamp: new Date().toISOString(), version: CONSENT_VERSION };
    setPrefs(next);
    setShowBanner(false);
    storeConsent(next);
  }, []);

  const rejectNonEssential = useCallback(() => {
    const next: ConsentPrefs = { necessary: true, analytics: false, marketing: false, timestamp: new Date().toISOString(), version: CONSENT_VERSION };
    setPrefs(next);
    setShowBanner(false);
    storeConsent(next);
  }, []);

  const openCustomize = useCallback(() => {
    const current = getStoredConsent() || { necessary: true, analytics: false, marketing: false, timestamp: new Date().toISOString(), version: CONSENT_VERSION };
    setPrefs(current);
    setShowModal(true);
  }, []);

  const savePrefs = useCallback((overrides?: Partial<ConsentPrefs>) => {
    const current = prefs || { necessary: true, analytics: false, marketing: false, timestamp: new Date().toISOString(), version: CONSENT_VERSION };
    const next: ConsentPrefs = { ...current, ...overrides, necessary: true, timestamp: new Date().toISOString(), version: CONSENT_VERSION };
    setPrefs(next);
    setShowModal(false);
    setShowBanner(false);
    storeConsent(next);
  }, [prefs]);

  const modal = useMemo(() => {
    if (!showModal || !prefs) return null;
    return (
      <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center">
        <div className="absolute inset-0 bg-black/40" onClick={() => setShowModal(false)} />
        <div className="relative w-full sm:max-w-lg mx-4 sm:mx-0 rounded-2xl border border-gray-200 bg-white shadow-xl">
          <div className="p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-1">Cookie-instellingen</h2>
            <p className="text-sm text-gray-600 mb-6">Kies welke cookies je wilt toestaan. Noodzakelijke cookies zijn altijd aan om Trouly goed te laten werken.</p>

            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-medium text-gray-900">Noodzakelijk</div>
                  <div className="text-sm text-gray-600">Altijd actief voor basisfunctionaliteit en beveiliging.</div>
                </div>
                <div className="text-sm text-gray-500">Altijd aan</div>
              </div>

              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-medium text-gray-900">Analytics</div>
                  <div className="text-sm text-gray-600">Helpt ons Trouly te verbeteren (Google & Vercel Analytics).</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={prefs.analytics}
                  onClick={() => setPrefs(prev => prev ? { ...prev, analytics: !prev.analytics } : prev)}
                  className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none"
                  style={{ backgroundColor: prefs.analytics ? '#5E3C44' : '#e5e7eb' }}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${prefs.analytics ? 'translate-x-5' : 'translate-x-1'}`} />
                </button>
              </div>

              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-medium text-gray-900">Marketing</div>
                  <div className="text-sm text-gray-600">Relevante content en advertenties (Meta Pixel).</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={prefs.marketing}
                  onClick={() => setPrefs(prev => prev ? { ...prev, marketing: !prev.marketing } : prev)}
                  className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none"
                  style={{ backgroundColor: prefs.marketing ? '#5E3C44' : '#e5e7eb' }}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${prefs.marketing ? 'translate-x-5' : 'translate-x-1'}`} />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 p-4 border-t bg-gray-50 rounded-b-2xl">
            <button
              type="button"
              className="rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-white"
              onClick={() => setShowModal(false)}
            >
              Annuleren
            </button>
            <button
              type="button"
              className="rounded-full bg-[#5E3C44] hover:bg-[#4A2D35] text-white px-4 py-2 text-sm font-medium"
              onClick={() => savePrefs()}
            >
              Voorkeuren opslaan
            </button>
          </div>
        </div>
      </div>
    );
  }, [showModal, prefs, savePrefs]);

  if (!showBanner && !showModal) return null;

  return (
    <>
      {showBanner && (
        <div className="fixed inset-x-0 bottom-0 z-[90]">
          <div className="mx-auto max-w-4xl m-4 rounded-2xl border border-gray-200 bg-white shadow-xl">
            <div className="p-4 sm:p-6">
              <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-1">Wij gebruiken cookies</h2>
              <p className="text-sm text-gray-600 mb-4">Trouly gebruikt cookies om de site goed te laten werken, statistieken bij te houden en relevante content te tonen. Kies wat bij je past.</p>
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-end">
                <button
                  type="button"
                  className="order-3 sm:order-1 rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  onClick={openCustomize}
                >
                  Kies voorkeuren
                </button>
                <button
                  type="button"
                  className="order-2 rounded-full bg-gray-200 text-gray-900 px-4 py-2 text-sm font-semibold hover:bg-gray-300"
                  onClick={rejectNonEssential}
                >
                  Weiger niet-noodzakelijke
                </button>
                <button
                  type="button"
                  className="order-1 sm:order-3 rounded-full bg-[#5E3C44] hover:bg-[#4A2D35] text-white px-4 py-2 text-sm font-semibold"
                  onClick={acceptAll}
                >
                  Accepteer alles
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {modal}
    </>
  );
}

