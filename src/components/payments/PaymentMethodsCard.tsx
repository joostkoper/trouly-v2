"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
import type { Couple } from '@/types';
import { RotateCcw, CreditCard, Banknote, Wallet, Globe, X, BookOpen, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { trackEvent } from '@/lib/analytics';
import { Toast } from '@/components/ui/toast';
import { useToast } from '@/hooks/useToast';

type StripeStatus = {
  connected: boolean;
  charges_enabled: boolean;
  payouts_enabled: boolean;
  details_submitted: boolean;
  requirements?: { currently_due?: string[] } | null;
};

type PaymentMethodKey = 'ideal' | 'card' | 'bancontact';
type PaymentToggleMap = Record<PaymentMethodKey, boolean>;

const INITIAL_PAYMENT_METHODS: PaymentToggleMap = { ideal: true, card: true, bancontact: false };

type RegistryWithMethods = Couple & { payment_methods_enabled?: Record<string, boolean> | null };

export default function PaymentMethodsCard({ onClose }: { onClose?: () => void }) {
  const supabase = createSupabaseClient();
  const { toast, showToast, hideToast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [stripeStatus, setStripeStatus] = useState<StripeStatus | null>(null);
  const [couple, setCouple] = useState<RegistryWithMethods | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isStartingOnboarding, setIsStartingOnboarding] = useState(false);
  const [isOpeningDashboard, setIsOpeningDashboard] = useState(false);
  const [loadingStripe, setLoadingStripe] = useState(true);
  const [loadingRegistry, setLoadingRegistry] = useState(true);
  const [hasCachedStripe, setHasCachedStripe] = useState(false);

  useEffect(() => {
    let canceled = false;
    const hydrate = async () => {
      try {
        const { data: auth } = await supabase.auth.getUser();
        const user = auth.user;
        if (!user) return;
        const { data: reg } = await supabase
          .from('registries')
          .select('*, payment_methods_enabled, registry_members!inner(user_id, role)')
          .eq('registry_members.user_id', user.id)
          .in('registry_members.role', ['owner', 'editor'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle<RegistryWithMethods & { registry_members: Array<{ user_id: string; role: string }> }>();
        if (!canceled) setCouple(reg ?? null);
      } finally {
        if (!canceled) setLoadingRegistry(false);
      }
    };
    void hydrate();
    return () => { canceled = true; };
  }, [supabase]);

  const stripeCacheKey = 'trouly_stripe_status';
  const STRIPE_STATUS_TTL_MS = 2 * 60 * 1000;

  const fetchStripeStatus = useCallback(async (sync = false, background = false) => {
    if (!background) setLoadingStripe(true);
    try {
      const url = `/api/stripe/account/status${sync ? '?sync=1' : ''}`;
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      const res = await fetch(url, { method: 'GET', credentials: 'include', headers: token ? { Authorization: `Bearer ${token}` } : undefined });
      if (!res.ok) return;
      const json = await res.json().catch(() => null) as Partial<StripeStatus> | null;
      if (!json) return;
      const next = {
        connected: Boolean(json.connected),
        charges_enabled: Boolean(json.charges_enabled),
        payouts_enabled: Boolean(json.payouts_enabled),
        details_submitted: Boolean(json.details_submitted),
        requirements: json.requirements ?? null,
      } as StripeStatus;
      setStripeStatus(next);
      try { sessionStorage.setItem(stripeCacheKey, JSON.stringify({ ts: Date.now(), value: json })); } catch {}
      // Notify other parts of the app (dashboard) that Stripe status has synced so they can refetch registry row
      if (sync) {
        try { window.dispatchEvent(new CustomEvent('trouly:stripe-synced', { detail: next })); } catch {}
      }
    } finally {
      if (!background) setLoadingStripe(false);
    }
  }, [supabase]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(stripeCacheKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.ts && Date.now() - parsed.ts < STRIPE_STATUS_TTL_MS && parsed.value) {
          const v = parsed.value as StripeStatus;
          setStripeStatus(v);
          setHasCachedStripe(true);
        }
      }
    } catch {}
    void fetchStripeStatus(false, hasCachedStripe);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchStripeStatus, hasCachedStripe]);

  // If we returned from Stripe onboarding, force a sync and optionally clean query params
  useEffect(() => {
    const ret = searchParams?.get('onboarding_return');
    const ref = searchParams?.get('onboarding_refresh');
    if (ret === '1' || ref === '1') {
      // Force sync to persist latest account flags in DB, then clean the URL params
      void (async () => {
        await fetchStripeStatus(true);
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete('onboarding_return');
          url.searchParams.delete('onboarding_refresh');
          router.replace(url.pathname + (url.searchParams.toString() ? `?${url.searchParams}` : ''), { scroll: false });
        } catch {}
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const startOnboarding = async () => {
    if (!couple?.id) { showToast('Maak eerst jullie lijst aan in de onboarding.'); try { window.location.assign('/onboarding'); } catch {} return; }
    try {
      setIsStartingOnboarding(true);
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      const res = await fetch('/api/stripe/onboard/start', { method: 'POST', credentials: 'include', headers: token ? { Authorization: `Bearer ${token}` } : undefined });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.url) setTimeout(() => { try { window.location.href = json.url as string; } catch {} }, 150);
      else { showToast('Kon Stripe-onboarding niet starten. Probeer het opnieuw.'); setIsStartingOnboarding(false); }
    } catch {
      showToast('Kon Stripe-onboarding niet starten. Controleer je verbinding.');
      setIsStartingOnboarding(false);
    }
  };

  const openStripeDashboard = async () => {
    try {
      setIsOpeningDashboard(true);
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      const res = await fetch('/api/stripe/dashboard/link', { method: 'GET', credentials: 'include', headers: token ? { Authorization: `Bearer ${token}` } : undefined });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.url) { window.open(json.url as string, '_blank', 'noopener,noreferrer'); setTimeout(() => setIsOpeningDashboard(false), 800); }
      else { showToast('Kon Stripe Dashboard niet openen.'); setIsOpeningDashboard(false); }
    } catch {
      showToast('Kon Stripe Dashboard niet openen.');
      setIsOpeningDashboard(false);
    }
  };

  type Method = { key: PaymentMethodKey; name: string; description: string; icon: 'card' | 'bank' | 'wallet' | 'globe' };
  const allMethods: Method[] = useMemo(() => ([
    { key: 'ideal', name: 'iDEAL', description: 'Populaire betaalmethode voor Nederlandse gasten.', icon: 'bank' },
    { key: 'card', name: 'Creditcard', description: 'Ondersteunt Visa, Mastercard, AmEx en wallets.', icon: 'card' },
    { key: 'bancontact', name: 'Bancontact', description: 'Veelgebruikt in België.', icon: 'bank' },
  ]), []);

  const [enabledMap, setEnabledMap] = useState<PaymentToggleMap>(INITIAL_PAYMENT_METHODS);
  const [orderedKeys, setOrderedKeys] = useState<PaymentMethodKey[]>([]);
  const [methodsHydrated, setMethodsHydrated] = useState(false);
  const storageKey = 'trouly_payment_methods';

  const orderFromMap = useCallback((map: PaymentToggleMap) => {
    const on = allMethods.filter(m => map[m.key]).map(m => m.key);
    const off = allMethods.filter(m => !map[m.key]).map(m => m.key);
    return [...on, ...off];
  }, [allMethods]);

  const normalizeMethods = useCallback((raw?: Record<string, boolean> | null): PaymentToggleMap | null => {
    if (!raw) return null;
    return {
      ideal: typeof raw.ideal === 'boolean' ? raw.ideal : false,
      card: typeof raw.card === 'boolean' ? raw.card : false,
      bancontact: typeof raw.bancontact === 'boolean' ? raw.bancontact : false,
    };
  }, []);

  useEffect(() => {
    if (loadingRegistry) return;

    const fromDb = normalizeMethods(couple?.payment_methods_enabled);
    let initial: PaymentToggleMap = fromDb ?? { ...INITIAL_PAYMENT_METHODS };

    if (!fromDb) {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          initial = {
            ideal: typeof parsed?.ideal === 'boolean' ? parsed.ideal : initial.ideal,
            card: typeof parsed?.card === 'boolean' ? parsed.card : initial.card,
            bancontact: typeof parsed?.bancontact === 'boolean' ? parsed.bancontact : initial.bancontact,
          };
        }
      } catch {}
    }

    setEnabledMap(initial);
    setOrderedKeys(orderFromMap(initial));
    setMethodsHydrated(true);
  }, [couple?.payment_methods_enabled, loadingRegistry, normalizeMethods, orderFromMap]);

  useEffect(() => {
    if (!methodsHydrated) return;
    try { localStorage.setItem(storageKey, JSON.stringify(enabledMap)); } catch {}
    if (!couple?.id) return;
    const persistDb = async () => {
      try { await supabase.from('registries').update({ payment_methods_enabled: enabledMap }).eq('id', couple.id); } catch {}
    };
    void persistDb();
  }, [enabledMap, methodsHydrated, couple?.id, supabase]);

  return (
    <div className="relative w-full max-w-lg sm:max-w-xl md:max-w-2xl bg-white rounded-2xl shadow-2xl p-4 sm:p-6 md:p-8 max-h-[85vh] overflow-y-auto overscroll-contain">
      <button
        onClick={onClose || (() => { try { history.back(); } catch {} })}
        aria-label="Sluiten"
        className="absolute top-4 right-4 p-2 rounded-full text-neutral-600 hover:bg-black/5"
      >
        <X className="h-5 w-5" />
      </button>

  <header className="mb-6">
    <h2 className="text-2xl font-semibold text-gray-900">Betaalmethoden</h2>
    <p className="mt-1 text-sm text-gray-600">Koppel Stripe en kies betaalopties.</p>
  </header>

  {/* Stripe explanation */}
  <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
    <div className="space-y-3 text-sm text-gray-700">
      <p>
        <strong>Trouly werkt samen met Stripe</strong>, het betaalplatform dat bijdragen veilig verwerkt en uitbetaalt naar jullie eigen rekening.
      </p>
      <p>
        Koppelen duurt minder dan vijf minuten. Stripe vraagt enkel basisgegevens zoals naam, adres en rekeningnummer.
      </p>
      <p>
        <em>Bekijk stap voor stap hoe het werkt.</em>
      </p>
      <div className="pt-1">
        <Link
          href="/hulp/stripe-verbinden"
          target="_blank"
          className="inline-flex items-center gap-2 rounded-full border border-gray-300 bg-white px-5 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50"
        >
          <BookOpen className="h-4 w-4" />
          Bekijk de handleiding
        </Link>
      </div>
    </div>
  </section>

  {/* Stripe Connect status */}
  <section className="mb-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
    <div className="flex items-center gap-2">
      <span className="text-sm font-medium text-gray-900">Stripe Connect status</span>
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {(() => {
        const ready = Boolean(stripeStatus?.connected && stripeStatus?.details_submitted && stripeStatus?.charges_enabled && stripeStatus?.payouts_enabled);
        const cls = ready
          ? 'rounded-full border border-gray-300 bg-white text-gray-800 hover:bg-gray-50 px-5 py-2 text-sm font-semibold'
          : 'rounded-full bg-[#5E3C44] hover:bg-[#4A2D35] text-white px-5 py-2 text-sm font-semibold';
        const handler = ready ? openStripeDashboard : startOnboarding;
        const isBusy = ready ? isOpeningDashboard : isStartingOnboarding;
        const label = ready
          ? (isOpeningDashboard ? 'Dashboard openen…' : 'Open Stripe Dashboard')
          : (isStartingOnboarding ? 'Stripe openen…' : 'Stripe instellen');
        return (
          <button onClick={handler} className={`${cls} inline-flex items-center gap-2`} disabled={loadingStripe || (!ready && !couple?.id) || isBusy} aria-busy={isBusy}>
            {(isBusy || loadingStripe) && (<span className="inline-block h-4 w-4 rounded-full border-2 border-white/70 border-t-transparent animate-spin" />)}
            <span>{loadingStripe ? 'Status laden…' : label}</span>
          </button>
        );
      })()}
          <button
            type="button"
            onClick={async () => { setIsRefreshing(true); await fetchStripeStatus(true); setIsRefreshing(false); }}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 text-gray-600 hover:bg-gray-50 ${isRefreshing ? 'opacity-80' : ''}`}
            aria-label="Status vernieuwen"
            title={isRefreshing ? 'Vernieuwen…' : 'Status vernieuwen'}
            aria-busy={isRefreshing}
          >
            <RotateCcw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
        {/* Removed inline help card; see handleiding above */}
      </section>

      {(isStartingOnboarding || isOpeningDashboard) && (
        <div className="absolute inset-0 z-50 bg-white/70 backdrop-blur-sm flex items-center justify-center">
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="inline-block h-10 w-10 rounded-full border-2 border-[#5E3C44] border-t-transparent animate-spin" aria-hidden />
            <p className="text-sm text-[#5E3C44] font-medium">
              {isStartingOnboarding ? 'Stripe openen…' : 'Dashboard openen…'}
            </p>
          </div>
        </div>
      )}

      {(() => {
        const stripeReady = Boolean(stripeStatus?.connected && stripeStatus?.details_submitted && stripeStatus?.charges_enabled && stripeStatus?.payouts_enabled);
        return (
      <div className={`${!stripeReady && !loadingStripe ? 'opacity-40 pointer-events-none' : ''}`}>
        {(['ideal','card','bancontact'] as PaymentMethodKey[]).map((key) => {
          const map: Record<PaymentMethodKey, LucideIcon> = { ideal: Banknote, card: CreditCard, bancontact: Banknote };
          const Icon = map[key] || Globe;
          const isOn = stripeReady ? !!enabledMap[key] : false;
          const name = key === 'ideal' ? 'iDEAL' : key === 'card' ? 'Creditcard' : 'Bancontact';
          const descr = key === 'ideal' ? 'Populaire betaalmethode voor Nederlandse gasten.' : key === 'card' ? 'Ondersteunt Visa, Mastercard, AmEx en wallets.' : 'Veelgebruikt in België.';
          return (
            <article key={key} className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition hover:shadow-md sm:flex-row sm:items-center sm:justify-between mb-4">
              <div className="flex items-start gap-3">
                <Icon className="h-5 w-5 text-[#5E3C44] mt-0.5" />
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">{name}</h3>
                  <p className="text-sm text-gray-500">{descr}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 sm:items-end">
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${isOn ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{isOn ? 'Actief' : 'Niet actief'}</span>
                <button type="button" aria-pressed={isOn} onClick={() => { const next = !isOn; setEnabledMap(prev => ({ ...prev, [key]: next })); showToast(`${name} ${next ? 'ingeschakeld' : 'uitgeschakeld'}`); }} className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none" style={{ backgroundColor: isOn ? '#5E3C44' : '#e5e7eb' }} aria-label={`${name} ${isOn ? 'uitschakelen' : 'inschakelen'}`}>
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${isOn ? 'translate-x-5' : 'translate-x-1'}`} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
        );
      })()}

      <Toast message={toast.message} isVisible={toast.isVisible} onClose={hideToast} />
    </div>
  );
}
