'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
// Using canonical table name directly
import { formatPrice } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Couple, Gift } from '@/types';
import { ArrowLeft, Euro, Heart, Lock } from 'lucide-react';
import dynamic from 'next/dynamic';
const PaymentModal = dynamic(() => import('@/components/payments/PaymentModal').then(m => m.PaymentModal), { ssr: false });

type RegistryApiResponse =
  | { registry: Couple; isOwner: boolean; requiresPassword: boolean }
  | { status: 'private'; requiresPassword: boolean; registryId: string; isOwner: false };

export default function GuestGiftPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;
  const gid = params.gid as string;

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [gift, setGift] = useState<Gift | null>(null);
  const [paidTotal, setPaidTotal] = useState<number>(0);
  const [forcePaymentSuccess, setForcePaymentSuccess] = useState(false);
  const [forcePaymentError, setForcePaymentError] = useState<string | null>(null);
  const [redirectBaseCents, setRedirectBaseCents] = useState<number | null>(null);
  const [committedAmountCents, setCommittedAmountCents] = useState<number | null>(null);
  const committedAmountRef = useRef<number | null>(null);
  const [redirectGuestEmail, setRedirectGuestEmail] = useState<string | null>(null);
  const [redirectTotalCents, setRedirectTotalCents] = useState<number | null>(null);
  const [redirectNetCents, setRedirectNetCents] = useState<number | null>(null);
  const [requiresPassword, setRequiresPassword] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [verifyingPassword, setVerifyingPassword] = useState(false);
  // Thank-you content
  const [thanksTitle, setThanksTitle] = useState<string>('');
  const [thanksMessage, setThanksMessage] = useState<string>('');
  const [p1Name, setP1Name] = useState<string>('');
  const [p2Name, setP2Name] = useState<string>('');
  const [thanksImageUrl, setThanksImageUrl] = useState<string>('');
  const [thanksFocalX, setThanksFocalX] = useState<number>(0.5);
  const [thanksFocalY, setThanksFocalY] = useState<number>(0.5);

  // Contribution UI state
  const [customAmount, setCustomAmount] = useState<string>('0');
  const [selectedQty, setSelectedQty] = useState<number>(1);
  const [showContributionForm, setShowContributionForm] = useState(false);
  const [giverName, setGiverName] = useState('');
  const [giverEmail, setGiverEmail] = useState('');
  const [giverMessage, setGiverMessage] = useState('');
  const [otherContributors, setOtherContributors] = useState('');
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [redirectLoading, setRedirectLoading] = useState(false);

  const [spPaymentIntent, setSpPaymentIntent] = useState<string | null>(null);
  const [spClientSecret, setSpClientSecret] = useState<string | null>(null);
  const [spRedirectStatus, setSpRedirectStatus] = useState<string | null>(null);
  const [detectedPaymentIntentId, setDetectedPaymentIntentId] = useState<string | null>(null);
  const [finalizeState, setFinalizeState] = useState<'idle'|'pending'|'ok'|'error'>('idle');
  type FinalizeResponse = {
    ok?: boolean;
    baseAmountCents?: number;
    totalCents?: number;
    netCents?: number;
    guestEmail?: string;
    giftId?: string;
  };
  const [finalizePayload, setFinalizePayload] = useState<FinalizeResponse | null>(null);

  // Simple email validation helper
  const isValidEmail = (value: string) => {
    const s = String(value || '').trim();
    // Basic format: local@domain.tld (no spaces)
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(s);
  };

  const reloadPaidTotal = useCallback(async (giftId: string) => {
    try {
      const res = await fetch(`/api/gifts/${giftId}/paid-total`, { method: 'GET' });
      const json = await res.json().catch(() => ({}));
      if (res.ok && typeof json?.total === 'number') setPaidTotal(json.total);
    } catch {}
  }, []);

  // SessionStorage persistence (per-tab) to survive transient Stripe flows
  useEffect(() => {
    try {
      if (typeof window === 'undefined') return;
      const ss = window.sessionStorage;
      const amt = Number(ss.getItem('sess.lastAmountCents') || '0');
      if (!committedAmountRef.current && amt > 0) { committedAmountRef.current = amt; setCommittedAmountCents(amt); }
      const n = ss.getItem('sess.lastGuestName'); if (n && !giverName) setGiverName(n);
      const e = ss.getItem('sess.lastGuestEmail'); if (e && !giverEmail) setGiverEmail(e);
      const m = ss.getItem('sess.lastMessage'); if (m && !giverMessage) setGiverMessage(m);
      const oc = ss.getItem('sess.lastOtherContributors'); if (oc && !otherContributors) setOtherContributors(oc);
      const ca = ss.getItem('sess.lastCustomAmount'); if (ca && customAmount === '0') setCustomAmount(ca);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { try { if (typeof window !== 'undefined') window.sessionStorage.setItem('sess.lastGuestName', giverName || ''); } catch {} }, [giverName]);
  useEffect(() => { try { if (typeof window !== 'undefined') window.sessionStorage.setItem('sess.lastGuestEmail', giverEmail || ''); } catch {} }, [giverEmail]);
  useEffect(() => { try { if (typeof window !== 'undefined') window.sessionStorage.setItem('sess.lastMessage', giverMessage || ''); } catch {} }, [giverMessage]);
  useEffect(() => { try { if (typeof window !== 'undefined') window.sessionStorage.setItem('sess.lastOtherContributors', otherContributors || ''); } catch {} }, [otherContributors]);
  useEffect(() => { try { if (typeof window !== 'undefined') window.sessionStorage.setItem('sess.lastCustomAmount', customAmount || ''); } catch {} }, [customAmount]);


  useEffect(() => {
    const load = async () => {
      try {
        const registryRes = await fetch(`/api/registries/public/${slug}`, { credentials: 'include' });
        if (registryRes.status === 404) {
          setNotFound(true);
          return;
        }
        if (!registryRes.ok) throw new Error('Registry laden mislukt');

        const registryData = (await registryRes.json()) as RegistryApiResponse;
        if (!('registry' in registryData)) {
          setRequiresPassword(Boolean(registryData.requiresPassword));
          setIsAuthorized(false);
          setLoading(false);
          return;
        }

        const coupleData = registryData.registry;

        setCouple(coupleData);
        setP1Name(coupleData.partner1_name || '');
        setP2Name(coupleData.partner2_name || '');
        setThanksTitle(coupleData.thankyou_title || '');
        setThanksMessage(coupleData.thankyou_message || '');
        setP1Name(coupleData.partner1_name || '');
        setP2Name(coupleData.partner2_name || '');
        if (coupleData.thankyou_image_url) setThanksImageUrl(coupleData.thankyou_image_url);
        if (typeof coupleData.thankyou_image_focal_x === 'number') setThanksFocalX(coupleData.thankyou_image_focal_x);
        if (typeof coupleData.thankyou_image_focal_y === 'number') setThanksFocalY(coupleData.thankyou_image_focal_y);

        setRequiresPassword(false);
        setIsAuthorized(true);

        // Load gift efficiently: decide query based on id shape to avoid extra round‑trip
        const giftRes = await fetch(`/api/gifts/${gid}`, { credentials: 'include' });
        const giftData = giftRes.ok ? ((await giftRes.json()) as Gift) : null;

        if (!giftData || giftData.registry_id !== coupleData.id || giftData.is_hidden) {
          setNotFound(true);
          return;
        }

        setGift(giftData);

        // Load paid total for this gift in background (do not block initial render)
        reloadPaidTotal(giftData.id);
      } catch (e) {
        console.warn('Gift detail load error', e);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    };

    if (slug && gid) load();
  }, [gid, slug, reloadPaidTotal]);

  // Handle return from redirect-based payments (card 3DS, iDEAL, etc.)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      const allCs = url.searchParams.getAll('payment_intent_client_secret');
      const allPi = url.searchParams.getAll('payment_intent');
      const allStatus = url.searchParams.getAll('redirect_status');
      setSpClientSecret(allCs.length > 0 ? allCs[allCs.length - 1] : url.searchParams.get('payment_intent_client_secret'));
      setSpPaymentIntent(allPi.length > 0 ? allPi[allPi.length - 1] : url.searchParams.get('payment_intent'));
      setSpRedirectStatus(allStatus.length > 0 ? allStatus[allStatus.length - 1] : url.searchParams.get('redirect_status'));
      let paymentIntentId: string | null = null;
      // Prefer a pair where status === succeeded
      for (let i = allStatus.length - 1; i >= 0; i--) {
        const st = String(allStatus[i] || '').toLowerCase();
        if (st === 'succeeded') {
          const cs = allCs[i] || null;
          if (cs && cs.includes('_secret_')) { paymentIntentId = cs.slice(0, cs.indexOf('_secret_')); break; }
          const pi = allPi[i] || null;
          if (pi) { paymentIntentId = pi; break; }
        }
      }
      // Fallbacks: last client_secret, else last payment_intent, else single params
      if (!paymentIntentId) {
        const lastCs = allCs.length > 0 ? allCs[allCs.length - 1] : url.searchParams.get('payment_intent_client_secret');
        if (lastCs && lastCs.includes('_secret_')) {
          paymentIntentId = lastCs.slice(0, lastCs.indexOf('_secret_'));
        }
      }
      if (!paymentIntentId) {
        const lastPi = allPi.length > 0 ? allPi[allPi.length - 1] : url.searchParams.get('payment_intent');
        if (lastPi) paymentIntentId = lastPi;
      }
      if (!paymentIntentId) return;
      setDetectedPaymentIntentId(paymentIntentId);
      setRedirectLoading(true);
      setFinalizeState('pending');
      // Finalize to ensure persistence, then show success overlay
      fetch('/api/stripe/finalize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentIntentId }),
      })
        .then(res => res.json().catch(() => ({} as FinalizeResponse)))
        .then(json => {
          setFinalizePayload(json);
          const ok = json?.ok === true;
          if (ok) {
            const bac = Number(json?.baseAmountCents || 0);
            if (bac > 0) setRedirectBaseCents(bac);
            if (json?.guestEmail) setRedirectGuestEmail(String(json.guestEmail));
            const giftIdentifier = typeof json?.giftId === 'string' && json.giftId ? json.giftId : undefined;
            if (giftIdentifier) reloadPaidTotal(giftIdentifier);
            try {
              const tc = Number(json?.totalCents || 0);
              const nc = Number(json?.netCents || 0);
              if (tc > 0) setRedirectTotalCents(tc);
              if (nc > 0) setRedirectNetCents(nc);
            } catch {}
            // Clear per-tab persisted inputs on success so a new payment starts clean
            try {
              const ss = window.sessionStorage;
              ['sess.lastAmountCents','sess.lastGuestName','sess.lastGuestEmail','sess.lastMessage','sess.lastOtherContributors','sess.lastCustomAmount']
                .forEach((k) => { try { ss.removeItem(k); } catch {} });
            } catch {}
            // Reset local input state for a fresh start
            try {
              setGiverName('');
              setGiverEmail('');
              setGiverMessage('');
              setOtherContributors('');
              setCustomAmount('0');
              setCommittedAmountCents(null);
              committedAmountRef.current = null;
            } catch {}
            setForcePaymentSuccess(true);
            setForcePaymentError(null);
            setFinalizeState('ok');
          } else {
            const status = (json?.status || json?.error || 'Betaling niet afgerond') as string;
            setForcePaymentSuccess(false);
            setForcePaymentError(status);
            setFinalizeState('error');
          }
        })
        .finally(() => {
          // Keep the contribution details view so the modal component stays mounted
          setShowContributionForm(false);
          setIsPaymentOpen(true);
          setRedirectLoading(false);
          // Clean the URL of Stripe params so we don't re-trigger or show mixed states
          try {
            const current = new URL(window.location.href);
            const sp = current.searchParams;
            ['payment_intent','payment_intent_client_secret','redirect_status'].forEach((k) => {
              while (sp.has(k)) sp.delete(k);
            });
            const next = current.pathname + (sp.toString() ? `?${sp.toString()}` : '');
            if (next !== window.location.pathname + window.location.search) {
              if (typeof history.replaceState === 'function') history.replaceState(null, '', next);
            }
          } catch {}
      });
    } catch {}
  }, [reloadPaidTotal]);

  useEffect(() => {
    if (!isPaymentOpen) {
      setForcePaymentSuccess(false);
      setForcePaymentError(null);
    }
  }, [isPaymentOpen]);

  const handlePasswordSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!passwordInput.trim()) {
      setPasswordError('Voer jullie wachtwoord in.');
      return;
    }

    setVerifyingPassword(true);
    setPasswordError('');

try {
  const res = await fetch(`/api/registries/public/${slug}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ password: passwordInput.trim() }),
  });
  if (!res.ok) {
    setPasswordError('Onjuist wachtwoord. Probeer het opnieuw.');
    return;
  }
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
    } catch (error) {
      console.warn('Error verifying gift page password', error);
      setPasswordError('Er ging iets mis. Probeer het opnieuw.');
    } finally {
      setVerifyingPassword(false);
    }
  };

  // Derived values for contribution UI
  const price: number | undefined = useMemo(() => {
    const p = gift?.price;
    return typeof p === 'number' ? p : undefined;
  }, [gift]);

  const hideFunding = Boolean(gift?.hide_progress);
  const showFunding = typeof price === 'number' && price > 0 && !hideFunding;
  const progress = useMemo(() => {
    if (!showFunding || typeof price !== 'number' || price <= 0) return 0;
    const pct = Math.max(0, Math.min(100, Math.round((paidTotal / price) * 100)));
    return pct;
  }, [showFunding, price, paidTotal]);

  const mode = gift?.payment_type;

  const portionCountRaw = gift?.portion_count ?? undefined;
  const portionAmountRaw = gift?.portion_amount ?? undefined;
  const portionCount = Math.max(0, Math.min(50, Number(portionCountRaw || 0)));
  const portionAmount = useMemo(() => {
    if (typeof portionAmountRaw === 'number' && portionAmountRaw > 0) return portionAmountRaw;
    if (typeof price === 'number' && price > 0 && portionCount > 0) return Number((price / portionCount).toFixed(2));
    return undefined;
  }, [portionAmountRaw, price, portionCount]);

  const customNumber = Number(customAmount);
  const hasTypedValue = !Number.isNaN(customNumber) && customNumber > 0;
  const ctaAmount: number | undefined = useMemo(() => {
    if (mode === 'split') {
      if (typeof portionAmount === 'number' && selectedQty > 0) {
        return portionAmount * selectedQty;
      }
      return undefined;
    }
    if (mode === 'all_or_nothing') {
      return typeof price === 'number' && price > 0 ? price : undefined;
    }
    if (mode === 'fixed_full') {
      return typeof price === 'number' && price > 0 ? price : undefined;
    }
    // flexible
    return hasTypedValue ? customNumber : undefined;
  }, [mode, portionAmount, selectedQty, price, hasTypedValue, customNumber]);
  const canProceed = Boolean(ctaAmount);

  // Store URL parsing for display
  const { storeDomain, storeHref } = useMemo(() => {
    let domain: string | null = null;
    let href: string | null = null;
    const raw = gift?.store_url ?? undefined;
    if (raw) {
      const trimmed = String(raw).trim();
      let url: URL | null = null;
      try { url = new URL(trimmed); } catch {
        try { url = new URL(`https://${trimmed}`); } catch { url = null; }
      }
      if (url) {
        let host = url.hostname.toLowerCase();
        if (host.startsWith('www.')) host = host.slice(4);
        domain = host;
        href = url.href;
      }
    }
    return { storeDomain: domain, storeHref: href };
  }, [gift]);

  if (redirectLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#5E3C44] border-t-transparent" />
          <p className="text-sm text-gray-700">Betaling ontvangen — even geduld…</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]"></div>
      </div>
    );
  }

  if (notFound || (!couple && !requiresPassword)) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Cadeau niet gevonden</h1>
          <p className="text-gray-600 mb-6">Dit cadeau bestaat niet of is verplaatst.</p>
          <Button onClick={() => router.push(`/${slug}/cadeaulijst`)} className="bg-[#5E3C44] hover:bg-[#4A2D35] text-white">Terug naar lijst</Button>
        </div>
      </div>
    );
  }

  if (requiresPassword && !isAuthorized) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-100 via-white to-white flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white/90 p-8 shadow-xl backdrop-blur">
          <div className="mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-[#5E3C44]/10 text-[#5E3C44]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900 text-center">Deze Trouly-lijst is privé.</h1>
          <p className="mt-2 text-center text-sm text-gray-600">Vraag het wachtwoord om de lijst te bekijken.</p>
          <form onSubmit={handlePasswordSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="registry-password" className="text-sm font-medium text-gray-700">Wachtwoord</label>
              <input
                id="registry-password"
                type="password"
                value={passwordInput}
                onChange={(event) => setPasswordInput(event.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-[#5E3C44] focus:ring-[#5E3C44]"
                placeholder="Wachtwoord"
                autoComplete="off"
              />
              {passwordError && <p className="mt-2 text-sm text-red-500">{passwordError}</p>}
            </div>
            <Button type="submit" disabled={verifyingPassword} className="w-full rounded-full bg-[#5E3C44] text-white hover:bg-[#4A2D35] disabled:cursor-not-allowed disabled:bg-gray-300">
              {verifyingPassword ? 'Controleren…' : 'Ontgrendel lijst'}
            </Button>
          </form>
        </div>
      </div>
    );
  }

  // With couple and gift
  return (
    <div className="min-h-screen bg-white">
      {/* Fallback success overlay to guarantee visibility even if PaymentModal is not shown by the browser */}
      {isPaymentOpen && forcePaymentSuccess && (
        <div className="fixed inset-0 z-[85] bg-black/40 backdrop-blur-sm flex items-center justify-center px-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white shadow-xl border border-gray-200 overflow-hidden">
            {/* Brand bar */}
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <img src="/Logo/TROULY-logo-brown.png" alt="Trouly" className="h-6 w-auto" />
              <button
                onClick={() => {
                  try {
                    const href = `/${slug}/cadeaulijst?reset=1`;
                    if (typeof window !== 'undefined') {
                      window.location.assign(href);
                    } else {
                      router.push(href);
                    }
                  } catch {
                    setIsPaymentOpen(false);
                  }
                }}
                className="text-gray-500 hover:text-gray-800 text-sm"
              >
                Sluiten
              </button>
            </div>
            {(() => {
              const total = typeof redirectTotalCents === 'number' && redirectTotalCents > 0
                ? redirectTotalCents
                : (typeof redirectBaseCents === 'number' && redirectBaseCents > 0 ? redirectBaseCents : 0);
              const net = typeof redirectNetCents === 'number' && redirectNetCents > 0
                ? redirectNetCents
                : (typeof redirectBaseCents === 'number' && redirectBaseCents > 0 ? redirectBaseCents : total);
              const serviceMode = couple?.service_fee_mode === 'owner_pays' ? 'owner_pays' : 'guest_pays';
              const contribution = serviceMode === 'owner_pays' ? (total || net) : (net || total);
              const safeContribution = contribution || total || net || 0;
              const safeTotal = total || (serviceMode === 'owner_pays' ? safeContribution : safeContribution);
              const service = Math.max(safeTotal - safeContribution, 0);
              const showService = serviceMode !== 'owner_pays' && service > 0;
              return (
                <>
                  {/* Optional thank-you image */}
                  {thanksImageUrl ? (
                    <div className="w-full h-48 sm:h-60 md:h-72 overflow-hidden border-b border-gray-100">
                      <img
                        src={thanksImageUrl}
                        alt={thanksTitle || 'Bedankt'}
                        className="w-full h-full object-cover"
                        style={{ objectPosition: `${Math.round((thanksFocalX || 0.5) * 100)}% ${Math.round((thanksFocalY || 0.5) * 100)}%` }}
                      />
                    </div>
                  ) : null}
                  <div className="p-6 sm:p-8">
                    <div className="px-2 sm:px-4">
                      <h2 className="text-2xl sm:text-3xl font-semibold text-gray-900">
                        {thanksTitle || 'Bedankt voor je bijdrage'}
                      </h2>
                      {(() => {
                        const defaultThanks = 'Een gebaar dat veel betekent.\nDankzij deze bijdrage wordt iets moois mogelijk gemaakt, iets dat voor altijd deel blijft van ons verhaal.';
                        const msg = (thanksMessage && String(thanksMessage).trim()) ? thanksMessage : defaultThanks;
                        return (
                          <p className="mt-3 text-gray-800 whitespace-pre-line">{msg}</p>
                        );
                      })()}
                      {(p1Name || p2Name) && (
                        <p className="mt-2 text-gray-700">— {[p1Name, p2Name].filter(Boolean).join(' & ')}</p>
                      )}
                    </div>

                    <div className="border-t border-gray-200 my-6" />

                    <p className="text-sm text-gray-700">
                      De betaling is ontvangen en bevestigd. Het stel ontvangt direct bericht, en een bevestiging wordt per e-mail verzonden.
                    </p>

                    <div className="border-t border-gray-200 my-6" />

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-gray-900">{gift?.title || 'Bijdrage'}</span>
                        {safeContribution > 0 && (
                          <span className="text-sm font-semibold text-gray-900">{formatPrice(safeContribution / 100)}</span>
                        )}
                      </div>
                      {safeContribution > 0 && (
                        <div className="rounded-xl border border-stone-200 bg-stone-50 p-5 text-sm text-stone-700 space-y-1 mb-1">
                          <div className="flex justify-between">
                            <span>Jullie bijdrage</span>
                            <span>{formatPrice(safeContribution / 100)}</span>
                          </div>
                          {showService && (
                            <div className="flex justify-between text-stone-500">
                              <span>Servicekosten</span>
                              <span>{formatPrice(service / 100)}</span>
                            </div>
                          )}
                          <div className="flex justify-between font-medium border-t border-stone-200 pt-2 mt-2">
                            <span>Totaal betaald</span>
                            <span>{formatPrice(safeTotal / 100)}</span>
                          </div>
                        </div>
                      )}
                      {redirectGuestEmail && (
                        <p className="text-xs text-stone-400">Bevestiging verzonden naar {redirectGuestEmail}</p>
                      )}
                    </div>

                    <div className="mt-6 text-center">
                      <button
                        onClick={() => {
                          try {
                            const href = `/${slug}/cadeaulijst?reset=1`;
                            if (typeof window !== 'undefined') {
                              window.location.assign(href);
                            } else {
                              router.push(href);
                            }
                          } catch {
                            setIsPaymentOpen(false);
                          }
                        }}
                        className="rounded-full bg-[#5E3C44] px-6 py-2 text-sm font-semibold text-white hover:bg-[#4A2D35]"
                      >
                        Terug naar cadeaulijst
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {isPaymentOpen && !!forcePaymentError && (
        <div className="fixed inset-0 z-[85] bg-black/40 backdrop-blur-sm flex items-center justify-center px-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white shadow-xl border border-gray-200 overflow-hidden">
            {/* Brand bar */}
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <img src="/Logo/TROULY-logo-brown.png" alt="Trouly" className="h-6 w-auto" />
              <button onClick={() => setIsPaymentOpen(false)} className="text-gray-500 hover:text-gray-800 text-sm">Sluiten</button>
            </div>
            <div className="p-6 sm:p-8">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600 border border-red-100">
                  {/* Alert icon via emoji fallback to avoid importing */}
                  <span className="text-xl" aria-hidden>!</span>
                </span>
                <div>
                  <h2 className="text-2xl sm:text-3xl font-semibold text-gray-900">Betaling niet gelukt</h2>
                  <p className="mt-1 text-sm text-gray-700">De bank heeft de betaling niet bevestigd. Er is geen geld afgeschreven.</p>
                </div>
              </div>

              <div className="mt-6 rounded-xl border border-white bg-red-50/60 p-5 text-sm text-gray-800">
                <p className="font-semibold text-gray-900">Wat kun je doen?</p>
                <ul className="mt-3 list-disc space-y-2 pl-5">
                  <li>Controleer in je bank- of betaalapp of er geen actie meer openstaat.</li>
                  <li>Probeer het opnieuw of kies een andere betaalmethode hieronder.</li>
                  <li>Blijft het misgaan? Neem contact op met {[p1Name, p2Name].filter(Boolean).join(' & ') || 'het bruidspaar'} of mail <a className="underline" href="mailto:contact@trouly.nl">contact@trouly.nl</a>.</li>
                </ul>
                {forcePaymentError && (
                  <p className="mt-4 text-xs text-gray-600">Technische melding: {forcePaymentError}</p>
                )}
              </div>

              <div className="mt-6 flex flex-col sm:flex-row sm:justify-end gap-3">
                <button
                  className="rounded-full bg-[#5E3C44] px-6 py-2 text-sm font-semibold text-white hover:bg-[#4A2D35]"
                  onClick={() => {
                    // Retry immediately in the payment modal (method step)
                    setForcePaymentError(null);
                    setForcePaymentSuccess(false);
                    setShowContributionForm(true); // keep contribution step mounted for modal host
                    // Force re-open to reinitialize modal in pay mode and reset method selection
                    setIsPaymentOpen(false);
                    setTimeout(() => setIsPaymentOpen(true), 0);
                  }}
                >
                  Probeer opnieuw
                </button>
                <button
                  className="rounded-full border border-gray-300 bg-white px-6 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50"
                  onClick={() => {
                    // Open modal to choose a different method; ensure host is mounted
                    setForcePaymentError(null);
                    setForcePaymentSuccess(false);
                    setShowContributionForm(true); // keep contribution step mounted for modal host
                    setIsPaymentOpen(false);
                    setTimeout(() => setIsPaymentOpen(true), 0);
                  }}
                >
                  Kies andere methode
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Top brand bar (scrolls with content) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 lg:pt-8 pb-0">
        <div className="flex items-center justify-start py-3 md:py-4">
          <img src="/Logo/TROULY-logo-brown.png" alt="Trouly" className="h-6 w-auto md:h-7" />
        </div>
        <div className="border-b border-gray-200 md:hidden" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-8">
        <div className="mb-8">
          {showContributionForm ? (
            <button
              type="button"
              onClick={() => setShowContributionForm(false)}
              className="inline-flex items-center text-base sm:text-lg font-medium text-gray-700 hover:text-gray-900"
            >
              <ArrowLeft className="h-5 w-5 mr-2" /> Terug naar het cadeau
            </button>
          ) : (
            <Link href={`/${slug}/cadeaulijst`} className="inline-flex items-center text-base sm:text-lg font-medium text-gray-700 hover:text-gray-900">
              <ArrowLeft className="h-5 w-5 mr-2" /> Terug naar lijst
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Details + Contribution or Contribution Form (moved left on desktop) */}
          <div className="w-full lg:col-span-5 order-2 lg:order-1">
            {!showContributionForm ? (
              <div className="space-y-6 sm:space-y-8">
                <div className="space-y-1">
                  <h1 className="text-3xl sm:text-4xl font-bold text-gray-900">{gift?.title}</h1>
                  {gift?.location && (
                    <p className="text-sm font-semibold text-gray-900">{gift.location}</p>
                  )}
                </div>

                {typeof price === 'number' && (
                  <div className="text-2xl font-bold text-black">{formatPrice(price)}</div>
                )}

                {gift?.description && (
                  <div className="prose prose-sm max-w-none text-gray-700">
                    <p>{gift.description}</p>
                  </div>
                )}

                {storeDomain && storeHref && (
                  <div>
                    <a href={storeHref} target="_blank" rel="noopener noreferrer" className="text-sm text-[#5E3C44]">URL: <span className="underline">{storeDomain}</span></a>
                  </div>
                )}

                <div className="p-6 sm:p-7 rounded-2xl border border-gray-200 bg-white shadow-sm">
                  {showFunding && (
                    <div className="mb-5">
                      <p className="text-sm text-gray-600 mb-2">{`${formatPrice(paidTotal)} opgehaald${typeof price === 'number' && price > 0 ? ` van ${formatPrice(price)} doel` : ''}`}</p>
                      <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div className="h-full bg-[#5E3C44]" style={{ width: `${progress}%` }} />
                      </div>
                    </div>
                  )}

                  {mode === 'split' ? (
                    <>
                      <p className="text-sm font-semibold text-gray-900 mb-2">Geef één of meer delen{portionAmount ? ` van ${formatPrice(portionAmount)}` : ''}</p>
                      <div>
                        <select
                          className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-[#5E3C44]"
                          value={selectedQty}
                          onChange={(e) => {
                            const v = Math.max(1, Math.min(Number(e.target.value) || 1, Math.max(1, portionCount)));
                            setSelectedQty(v);
                          }}
                          disabled={portionCount <= 0}
                        >
                          {Array.from({ length: Math.max(1, portionCount) }).map((_, i) => {
                            const val = i + 1;
                            const label = val === 1 ? '1 deel' : `${val} delen`;
                            return (
                              <option key={val} value={val}>{label}</option>
                            );
                          })}
                        </select>
                      </div>
                    </>
                  ) : mode === 'all_or_nothing' ? (
                    <>
                      <p className="text-sm font-semibold text-gray-900 mb-2">Schenk het volledige cadeau</p>
                    </>
                  ) : mode === 'fixed_full' ? (
                    <>
                      <p className="text-sm font-semibold text-gray-900 mb-2">Schenk het volledige cadeau</p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-semibold text-gray-900 mb-2">{showFunding && typeof price === 'number' ? `Geef een bedrag tot ${formatPrice(price)}` : 'Geef een bedrag naar keuze'}</p>
                      <div className="relative">
                        <Euro className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-black" />
                        <Input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="0.01"
                          className={`pl-10 w-full appearance-none ${hasTypedValue ? 'text-gray-900' : 'text-gray-400'}`}
                          value={customAmount}
                          onChange={(e) => setCustomAmount(e.target.value)}
                          onFocus={() => { if (customAmount === '0') setCustomAmount(''); }}
                          onBlur={(e) => {
                            const v = e.target.value.trim();
                            const n = Number(v);
                            if (!v || Number.isNaN(n) || n <= 0) {
                              setCustomAmount('0');
                            } else {
                              setCustomAmount(String(n));
                            }
                          }}
                        />
                      </div>
                    </>
                  )}

                  {(() => {
                    const label = ctaAmount ? `Schenk ${formatPrice(ctaAmount)}` : 'Schenk bedrag';
                    const cents = Math.max(1, Math.round((ctaAmount || 0) * 100));
                    return (
                      <div className="mt-4">
                        <Button
                          size="lg"
                          className="w-full rounded-lg bg-[#5E3C44] hover:bg-[#4A2D35] text-white"
                          disabled={!canProceed}
                          onClick={() => { committedAmountRef.current = cents; setCommittedAmountCents(cents); try { if (typeof window !== 'undefined') window.sessionStorage.setItem('sess.lastAmountCents', String(cents)); } catch {}; setShowContributionForm(true); }}
                        >
                          <Heart className="h-4 w-4 mr-2" />
                          {label}
                        </Button>
                      </div>
                    );
                  })()}

                  <style jsx global>{`
                    input[type='number'].appearance-none::-webkit-outer-spin-button,
                    input[type='number'].appearance-none::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
                    input[type='number'].appearance-none { -moz-appearance: textfield; }
                  `}</style>
                </div>
              </div>
            ) : (
              <div className="space-y-6 sm:space-y-8">
                {/* Personal header and intro */}
                <div className="space-y-2">
                  <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">Een persoonlijke boodschap</h2>
                  <p className="text-sm sm:text-base text-gray-600">Schrijf een wens, herinnering of lieve woorden. Een kleine boodschap maakt het cadeau extra bijzonder.</p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-base font-medium text-gray-800">Wens of boodschap</label>
                    <textarea
                      value={giverMessage}
                      onChange={(e) => setGiverMessage(e.target.value)}
                      rows={5}
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-[#5E3C44] focus:ring-1 focus:ring-[#5E3C44]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-base font-medium text-gray-800">Naam of namen</label>
                    <Input value={giverName} onChange={(e) => setGiverName(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-base font-medium text-gray-800">E-mailadres</label>
                    <Input
                      type="email"
                      value={giverEmail}
                      onChange={(e) => setGiverEmail(e.target.value)}
                      aria-invalid={Boolean(giverEmail) && !isValidEmail(giverEmail)}
                      aria-describedby={!isValidEmail(giverEmail || '') ? 'email-error' : undefined}
                    />
                    {giverEmail && !isValidEmail(giverEmail) && (
                      <p id="email-error" className="text-sm text-red-600">Voer een geldig e‑mailadres in.</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-base font-medium text-gray-800">Andere bijdragers (optioneel)</label>
                    <Input
                      value={otherContributors}
                      onChange={(e) => setOtherContributors(e.target.value)}
                    />
                  </div>
                </div>

                {(() => {
                  const baseEuros = ctaAmount || 0;
                  // Derive raw cents without clamping up; treat < €0,05 as invalid
                  const rawCents = Math.round(baseEuros * 100);
                  const baseCents = rawCents >= 5 ? rawCents : 0;
                  const allowModal = isPaymentOpen || forcePaymentSuccess || Boolean(forcePaymentError);
                  if (!couple || !gift || (!allowModal && baseCents < 5)) return null;
                  const name = giverName?.trim() || '';
                  const email = giverEmail?.trim() || '';
                  const msg = giverMessage?.trim() || '';

                  const emailIsValid = isValidEmail(email);
                  return (
                    <>
                      <Button
                        size="lg"
                        className="w-full rounded-lg bg-[#5E3C44] hover:bg-[#4A2D35] text-white"
                        onClick={() => {
                          if (!canProceed) return; // double guard
                          const existing = committedAmountRef.current;
                          const localCents = existing && existing > 0 ? existing : baseCents;
                          if (!localCents || localCents < 5) return; // safety
                          committedAmountRef.current = localCents;
                          setCommittedAmountCents((prev) => (prev && prev > 0 ? prev : localCents));
                          setIsPaymentOpen(true);
                        }}
                        disabled={!emailIsValid || !canProceed}
                        aria-disabled={!emailIsValid || !canProceed}
                      >
                        Ga verder naar betaling
                      </Button>
                      <PaymentModal
                        open={isPaymentOpen}
                        onOpenChange={setIsPaymentOpen}
                        registryId={couple.id}
                        giftId={gift.id}
                        successReturnUrl={`/${slug}/cadeaulijst/cadeau/${gid}`}
                        amountCents={(forcePaymentSuccess && (redirectNetCents ?? 0) > 0)
                          ? (redirectNetCents as number)
                          : (committedAmountRef.current ?? committedAmountCents ?? baseCents)}
                        paidTotalCents={redirectTotalCents ?? undefined}
                        paidNetCents={redirectNetCents ?? undefined}
                        guestName={name}
                        guestEmail={email}
                        message={msg}
                        otherContributors={otherContributors}
                        giftTitle={gift.title || 'Bijdrage'}
                        giftImageUrl={gift.image_url || undefined}
                        onEditAmount={() => {
                          try {
                            setIsPaymentOpen(false);
                            setShowContributionForm(false);
                            const prev = committedAmountRef.current ?? committedAmountCents;
                            if (prev && prev > 0) {
                              // Populate the amount input so ctaAmount is defined when proceeding again
                              setCustomAmount(String((prev / 100).toFixed(2)));
                            }
                          } catch {}
                        }}
                        onEditMessage={() => {
                          try {
                            setIsPaymentOpen(false);
                            setShowContributionForm(true);
                          } catch {}
                        }}
                        forceSuccess={forcePaymentSuccess}
                        forceErrorMessage={forcePaymentError}
                        onForcedStateConsumed={() => {
                          setForcePaymentSuccess(false);
                          setForcePaymentError(null);
                        }}
                        onSuccess={() => {
                          reloadPaidTotal(gift.id);
                          try {
                            const ss = window.sessionStorage;
                            ['sess.lastAmountCents','sess.lastGuestName','sess.lastGuestEmail','sess.lastMessage','sess.lastOtherContributors','sess.lastCustomAmount']
                              .forEach((k) => { try { ss.removeItem(k); } catch {} });
                          } catch {}
                          try {
                            setGiverName('');
                            setGiverEmail('');
                            setGiverMessage('');
                            setOtherContributors('');
                            setCustomAmount('0');
                            setCommittedAmountCents(null);
                            committedAmountRef.current = null;
                          } catch {}
                        }}
                        onBack={() => {
                          try {
                            setIsPaymentOpen(false);
                            setShowContributionForm(true);
                          } catch {}
                        }}
                      />
                    </>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Large Image (moved right on desktop) */}
          <div className="w-full lg:col-span-7 lg:h-full order-1 lg:order-2">
            <div className="w-full overflow-hidden rounded-2xl bg-gray-100 shadow-sm aspect-[16/10] md:aspect-[4/3] lg:aspect-auto lg:max-h-[900px]">
              {gift?.image_url ? (
                <img
                  src={gift.image_url}
                  alt={gift.title}
                  className="w-full h-full object-cover"
                  decoding="async"
                  fetchPriority="high"
                />
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Footer intentionally hidden on gift detail page */}
    </div>
  );
}
