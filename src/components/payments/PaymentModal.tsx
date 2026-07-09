"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { motion, AnimatePresence } from 'framer-motion';
import dynamic from 'next/dynamic';
import { X, AlertTriangle, CreditCard, Banknote, Pencil, ArrowLeft, ChevronDown } from 'lucide-react';
import { formatPrice } from '@/lib/utils';
import { createSupabaseClient } from '@/lib/supabase';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';

const GiftPayment = dynamic(() => import('@/components/payments/GiftPayment'), { ssr: false });

type SupportedPmType = 'ideal' | 'card' | 'bancontact';

type PaymentModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  registryId: string;
  giftId: string;
  amountCents: number;
  successReturnUrl?: string;
  paidTotalCents?: number;
  paidNetCents?: number;
  guestName: string;
  guestEmail: string;
  message: string;
  otherContributors?: string;
  giftTitle?: string;
  giftImageUrl?: string;
  forceSuccess?: boolean;
  forceErrorMessage?: string | null;
  onForcedStateConsumed?: () => void;
  onSuccess?: () => void;
  onEditAmount?: () => void;
  onEditMessage?: () => void;
  onBack?: () => void;
};

export function PaymentModal({ open, onOpenChange, registryId, giftId, amountCents, successReturnUrl, paidTotalCents, paidNetCents, guestName, guestEmail, message, otherContributors, giftTitle, giftImageUrl, forceSuccess, forceErrorMessage, onForcedStateConsumed, onSuccess, onEditAmount, onEditMessage, onBack }: PaymentModalProps) {
  useBodyScrollLock(open);
  // Initialize mode synchronously from forced flags to avoid first-render pay-mode flash
  const [mode, setMode] = useState<'pay' | 'success' | 'error'>(() => (forceSuccess ? 'success' : (forceErrorMessage ? 'error' : 'pay')));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feeMode, setFeeMode] = useState<'guest_pays' | 'owner_pays'>('guest_pays');
  const [feePercent, setFeePercent] = useState<number>(3.5);
  const [, setClientSecret] = useState<string | null>(null);
  const [pmType, setPmType] = useState<SupportedPmType | ''>('');
  const [isPiCreating, setIsPiCreating] = useState<boolean>(false);
  const supabase = createSupabaseClient();
  const [pmEnabled, setPmEnabled] = useState<{ ideal: boolean; card: boolean; bancontact: boolean } | null>(null);
  // Keep track of the latest client secret to recover from edge cases where Stripe returns an error
  const [lastClientSecret, setLastClientSecret] = useState<string | null>(null);
  const [pmList, setPmList] = useState<SupportedPmType[]>([]);
  // Thank-you template (optional)
  const [thanksTitle, setThanksTitle] = useState<string>('');
  const [thanksMessage, setThanksMessage] = useState<string>('');
  const [thanksImageUrl, setThanksImageUrl] = useState<string>('');
  const [thanksFocalX, setThanksFocalX] = useState<number>(0.5);
  const [thanksFocalY, setThanksFocalY] = useState<number>(0.5);
  const [p1Name, setP1Name] = useState<string>('');
  const [p2Name, setP2Name] = useState<string>('');
  const [successBreakdown, setSuccessBreakdown] = useState<{
    totalCents: number;
    baseCents: number;
    guestServiceCents: number;
    netCents: number;
  } | null>(null);
  const [paymentAttempt, setPaymentAttempt] = useState(0);
  // Lock the amount for the duration of an open payment attempt to avoid accidental resets
  const [lockedAmountCents, setLockedAmountCents] = useState<number>(amountCents || 0);
  const [summaryOpen, setSummaryOpen] = useState(false);
  // Retry fetching paid summary on success to avoid race conditions
  const [successFetchAttempt, setSuccessFetchAttempt] = useState(0);
  type FinalizeResult = { baseAmountCents: number; totalCents: number; netCents: number };
  const [finalizeResult, setFinalizeResult] = useState<FinalizeResult | null>(null);
  const activeIntentRef = useRef<{ paymentIntentId: string; reservationId: string; clientSecret: string } | null>(null);
  const modeRef = useRef(mode);
  const previousPmTypeRef = useRef<SupportedPmType | ''>('');

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const rememberActiveIntent = useCallback((intent: { paymentIntentId: string; reservationId: string; clientSecret: string }) => {
    activeIntentRef.current = intent;
  }, []);

  const clearActiveIntent = useCallback(() => {
    activeIntentRef.current = null;
  }, []);

  const releaseActiveIntent = useCallback(async () => {
    const current = activeIntentRef.current;
    if (!current || modeRef.current === 'success') return;
    activeIntentRef.current = null;

    try {
      await fetch('/api/stripe/checkout/release', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify(current),
      });
    } catch {}
  }, []);

  const baseCents = lockedAmountCents || 0;
  const platformFeeCents = useMemo(() => Math.round(baseCents * (feePercent / 100)), [baseCents, feePercent]);
  const guestPlatformFeeCents = useMemo(() => feeMode === 'guest_pays' ? platformFeeCents : 0, [feeMode, platformFeeCents]);

  // Simplified: service fee is a flat percentage; Stripe fees are covered within it.
  const serviceFeeCents = useMemo(() => {
    if (feeMode === 'owner_pays') return 0;
    return guestPlatformFeeCents;
  }, [feeMode, guestPlatformFeeCents]);

  const coupleReceivesCents = useMemo(() => {
    if (feeMode === 'owner_pays') return baseCents - platformFeeCents; // not shown in UI
    return baseCents; // guest pays
  }, [feeMode, baseCents, platformFeeCents]);

  const totalCents = useMemo(() => {
    if (feeMode === 'owner_pays') return baseCents;
    return baseCents + (serviceFeeCents ?? 0);
  }, [feeMode, baseCents, serviceFeeCents]);

  // Reset when opened, but respect forced success/error to avoid pay-mode flash
  useEffect(() => {
    if (open) {
      const initialMode: 'pay' | 'success' | 'error' = forceSuccess ? 'success' : (forceErrorMessage ? 'error' : 'pay');
      setMode(initialMode);
      setErrorMsg(forceErrorMessage || null);
      setSuccessBreakdown(null);
      setPaymentAttempt((n) => n + 1);
      setSuccessFetchAttempt(0);
      // Lock the amount from props when (re)opening
      setLockedAmountCents(typeof amountCents === 'number' ? amountCents : 0);
      setFinalizeResult(null);
      clearActiveIntent();
      previousPmTypeRef.current = '';
      // Ensure we start at method selection when retrying
      if (initialMode === 'pay') setPmType('');
      if (initialMode !== 'pay') setIsPiCreating(false);
    }
  }, [open, amountCents, forceSuccess, forceErrorMessage, clearActiveIntent]);

  useEffect(() => {
    if (!open) void releaseActiveIntent();
  }, [open, releaseActiveIntent]);

  // Listen for finalize result dispatched by GiftPayment for immediate card flows
  useEffect(() => {
    const handler = (e: Event) => {
      const ce = e as CustomEvent<FinalizeResult | null>;
      const d = ce.detail;
      if (!d) return;
      const baseAmountCents = Number(d.baseAmountCents || 0);
      const totalCents = Number(d.totalCents || 0);
      const netCents = Number(d.netCents || 0);
      setFinalizeResult({ baseAmountCents, totalCents, netCents });
    };
    if (open) window.addEventListener('trouly:payment-finalized', handler as EventListener);
    return () => { try { window.removeEventListener('trouly:payment-finalized', handler as EventListener); } catch {} };
  }, [open]);

  // Allow parent to force the success screen (e.g., iDEAL return).
  useEffect(() => {
    if (open && forceSuccess) {
      clearActiveIntent();
      setMode('success');
      // Prefer finalize-provided totals if available
      if (typeof paidTotalCents === 'number' && paidTotalCents > 0) {
        // Base should equal net (amount to couple) for guest_pays; for owner_pays it's base as well.
        // Trust paidNetCents from finalize if present; otherwise fall back to locked base.
        const base = (typeof paidNetCents === 'number' && paidNetCents > 0) ? paidNetCents : baseCents;
        const total = paidTotalCents;
        const net = (typeof paidNetCents === 'number' && paidNetCents > 0) ? paidNetCents : coupleReceivesCents;
        const guestService = Math.max(total - base, 0);
        setSuccessBreakdown({ totalCents: total, baseCents: base, guestServiceCents: guestService, netCents: net });
      }
      onForcedStateConsumed?.();
    }
  }, [open, forceSuccess, paidTotalCents, paidNetCents, baseCents, coupleReceivesCents, onForcedStateConsumed, clearActiveIntent]);

  useEffect(() => {
    if (open && forceErrorMessage) {
      setMode('error');
      setErrorMsg(forceErrorMessage);
      setIsPiCreating(false);
      onForcedStateConsumed?.();
    }
  }, [open, forceErrorMessage, onForcedStateConsumed]);

  // On success, fetch the actual paid breakdown from payments to avoid placeholders,
  // but do not overwrite a valid breakdown coming from redirect finalize.
  // Retry DB fetch with a small backoff to avoid rapid flicker
  const MAX_FETCH_ATTEMPTS = 8;
  const FETCH_DELAY_MS = 500;

  // If we are in success mode and props with paid totals arrive late, derive a breakdown immediately
  useEffect(() => {
    if (mode !== 'success') return;
    const hasValid = successBreakdown && successBreakdown.baseCents >= 5 && successBreakdown.totalCents >= 5;
    if (hasValid) return;
    if (typeof paidTotalCents === 'number' && paidTotalCents > 0) {
      const base = (typeof paidNetCents === 'number' && paidNetCents > 0) ? paidNetCents : coupleReceivesCents;
      const total = paidTotalCents;
      const net = (typeof paidNetCents === 'number' && paidNetCents > 0) ? paidNetCents : coupleReceivesCents;
      const guestService = Math.max(total - base, 0);
      setSuccessBreakdown({ totalCents: total, baseCents: base, guestServiceCents: guestService, netCents: net });
    }
  }, [mode, paidTotalCents, paidNetCents, coupleReceivesCents, successBreakdown]);
  useEffect(() => {
    const fetchPaid = async () => {
      if (mode !== 'success' || !registryId || !giftId) return;
      // If we already have a sensible base (>= €0.05) from finalize, keep it.
      if (successBreakdown && successBreakdown.baseCents >= 5 && successBreakdown.totalCents >= 5) return;
      try {
        interface PaymentSummaryRow {
          amount: number | string | null;
          base_amount: number | string | null;
          net_amount: number | string | null;
        }

        const { data } = await supabase
          .from('payments')
          .select('amount, base_amount, net_amount')
          .eq('registry_id', registryId)
          .eq('gift_id', giftId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle<PaymentSummaryRow>();

        const toCents = (value: number | string | null | undefined) => {
          if (typeof value === 'number') return Math.round(value * 100);
          const parsed = Number(value ?? 0);
          return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
        };

        if (data) {
          const baseFromDb = toCents(data.base_amount);
          const totalFromDb = toCents(data.amount);
          const netFromDb = toCents(data.net_amount);
          const baseFallback = (typeof paidNetCents === 'number' && paidNetCents > 0)
            ? paidNetCents
            : coupleReceivesCents;
          const totalEstimate = (typeof paidTotalCents === 'number' && paidTotalCents > 0)
            ? paidTotalCents
            : (feeMode === 'owner_pays' ? baseCents : (totalCents ?? baseCents + (serviceFeeCents ?? 0)));
          const base = baseFromDb && baseFromDb >= 5 ? baseFromDb : baseFallback;
          const total = totalFromDb || totalEstimate;
          const net = netFromDb || baseFallback;
          const guestService = Math.max(total - base, 0);
          const ok = base >= 5 && total >= 5;
          setSuccessBreakdown({ totalCents: total, baseCents: base, guestServiceCents: guestService, netCents: net });
          if (!ok && successFetchAttempt < MAX_FETCH_ATTEMPTS) {
            setTimeout(() => setSuccessFetchAttempt((n) => n + 1), FETCH_DELAY_MS);
          }
        } else if (successFetchAttempt < MAX_FETCH_ATTEMPTS) {
          setTimeout(() => setSuccessFetchAttempt((n) => n + 1), FETCH_DELAY_MS);
        }
      } catch {}
    };
    fetchPaid();
  }, [mode, registryId, giftId, baseCents, coupleReceivesCents, feeMode, totalCents, serviceFeeCents, paidTotalCents, paidNetCents, successBreakdown, successFetchAttempt, supabase]);

  // Derive success summary values with strong preference for finalize results
  const displayBaseCents = useMemo(() => {
    // Immediate render preference: if we're in success and parent provided net, use it
    if (mode === 'success' && typeof paidNetCents === 'number' && paidNetCents > 0) return paidNetCents;
    const fallback: FinalizeResult | null = (typeof paidNetCents === 'number' && paidNetCents > 0)
      ? { netCents: paidNetCents, baseAmountCents: paidNetCents, totalCents: paidTotalCents || 0 }
      : null;
    const f = finalizeResult || fallback;
    if (f && f.netCents >= 5) return f.netCents;
    if (successBreakdown && successBreakdown.baseCents >= 5) return successBreakdown.baseCents;
    return 0;
  }, [mode, finalizeResult, paidNetCents, paidTotalCents, successBreakdown]);

  const displayTotalCents = useMemo(() => {
    if (mode === 'success' && typeof paidTotalCents === 'number' && paidTotalCents > 0) return paidTotalCents;
    const fallback: FinalizeResult | null = (typeof paidTotalCents === 'number' && paidTotalCents > 0)
      ? { totalCents: paidTotalCents, netCents: paidNetCents || 0, baseAmountCents: paidNetCents || 0 }
      : null;
    const f = finalizeResult || fallback;
    if (f && f.totalCents >= 5) return f.totalCents;
    if (successBreakdown && successBreakdown.totalCents >= 5) return successBreakdown.totalCents;
    return 0;
  }, [mode, finalizeResult, paidTotalCents, paidNetCents, successBreakdown]);

  const displayServiceCents = useMemo(() => {
    if (displayBaseCents >= 5 && displayTotalCents >= 5) return Math.max(displayTotalCents - displayBaseCents, 0);
    if (successBreakdown && successBreakdown.guestServiceCents >= 0) return successBreakdown.guestServiceCents;
    return 0;
  }, [displayBaseCents, displayTotalCents, successBreakdown]);

  const displayContributionCents = useMemo(() => {
    if (feeMode === 'owner_pays') {
      if (displayTotalCents >= 5) return displayTotalCents;
      if (displayBaseCents >= 5) return displayBaseCents;
      return displayTotalCents || displayBaseCents;
    }
    return displayBaseCents;
  }, [feeMode, displayBaseCents, displayTotalCents]);

  const isSummaryReady = useMemo(() => {
    if (feeMode === 'owner_pays') return displayContributionCents >= 5 && displayTotalCents >= 5;
    return displayBaseCents >= 5 && displayTotalCents >= 5;
  }, [feeMode, displayContributionCents, displayBaseCents, displayTotalCents]);

  const displayHeaderCents = useMemo(() => {
    if (feeMode !== 'owner_pays') {
      if (displayTotalCents >= 5) return displayTotalCents;
      if (displayContributionCents >= 5) return displayContributionCents;
      return displayTotalCents || displayContributionCents;
    }
    return displayContributionCents;
  }, [feeMode, displayTotalCents, displayContributionCents]);

  // Load fee settings for this registry
  useEffect(() => {
    const load = async () => {
      if (!registryId) return;
      try {
        interface RegistrySettingsRow {
          service_fee_mode: 'guest_pays' | 'owner_pays' | null;
          service_fee_percent: number | null;
          payment_methods_enabled: Record<string, boolean> | null;
          partner1_name: string | null;
          partner2_name: string | null;
          stripe_account_id: string | null;
        }

        const { data } = await supabase
          .from('registries')
          .select('service_fee_mode, service_fee_percent, payment_methods_enabled, partner1_name, partner2_name, stripe_account_id')
          .eq('id', registryId)
          .single<RegistrySettingsRow>();

        if (data) {
          setFeeMode(data.service_fee_mode ?? 'guest_pays');
          setFeePercent(typeof data.service_fee_percent === 'number' ? data.service_fee_percent : 3.5);

          const pmRaw = data.payment_methods_enabled as Record<string, boolean> | null;
          const supportedKeys: SupportedPmType[] = ['ideal', 'card', 'bancontact'];
          const mapped = {
            ideal: Boolean(pmRaw?.ideal),
            card: Boolean(pmRaw?.card),
            bancontact: Boolean(pmRaw?.bancontact),
          } as const;
          setPmEnabled(mapped);
          const dynamicList = supportedKeys.filter((key) => Boolean(pmRaw?.[key]));
          const defaultList: SupportedPmType[] = ['ideal', 'card'];
          const list: SupportedPmType[] = pmRaw ? dynamicList : defaultList;
          setPmList(list);
          setPmType((current) => (list.includes(current as SupportedPmType) ? current : ''));
          setP1Name(data.partner1_name ?? '');
          setP2Name(data.partner2_name ?? '');

          if (list.length === 1) setPmType(list[0]);
        }
      } catch {}
      // Load thank-you template (ignore failures)
      try {
        interface ThankYouRow {
          thankyou_title: string | null;
          thankyou_message: string | null;
          thankyou_image_url: string | null;
          thankyou_image_focal_x: number | null;
          thankyou_image_focal_y: number | null;
        }

        const { data: tmpl } = await supabase
          .from('registries')
          .select('thankyou_title, thankyou_message, thankyou_image_url, thankyou_image_focal_x, thankyou_image_focal_y')
          .eq('id', registryId)
          .maybeSingle<ThankYouRow>();

        if (tmpl) {
          if (tmpl.thankyou_title) setThanksTitle(tmpl.thankyou_title);
          if (tmpl.thankyou_message) setThanksMessage(tmpl.thankyou_message);
          if (tmpl.thankyou_image_url) setThanksImageUrl(tmpl.thankyou_image_url);
          if (typeof tmpl.thankyou_image_focal_x === 'number') setThanksFocalX(tmpl.thankyou_image_focal_x);
          if (typeof tmpl.thankyou_image_focal_y === 'number') setThanksFocalY(tmpl.thankyou_image_focal_y);
        }
      } catch {}
    };
    load();
  }, [registryId, supabase]);

  // When the selected payment method changes, reset client secret so a fresh
  // PaymentIntent is created for the new method and the Stripe UI updates.
  // Avoid triggering loader when not in pay mode (e.g., success after redirect)
  useEffect(() => {
    if (pmType) {
      if (previousPmTypeRef.current && previousPmTypeRef.current !== pmType) {
        void releaseActiveIntent();
      }
      previousPmTypeRef.current = pmType;
      setClientSecret(null);
      if (mode === 'pay') setIsPiCreating(true);
    }
  }, [pmType, mode, releaseActiveIntent]);

  // When switching back to pay mode (e.g., after an error retry), ensure we keep the locked amount
  useEffect(() => {
    if (mode === 'pay' && (typeof amountCents === 'number')) {
      setLockedAmountCents((prev) => (prev && prev > 0 ? prev : amountCents));
    }
  }, [mode, amountCents]);

  // Debug overlay removed per request

  // Removed dynamic adjust; we create the PI with method-specific total

  const handlePaymentSuccess = async () => {
    modeRef.current = 'success';
    clearActiveIntent();
    setMode('success');
    try { onSuccess?.(); } catch {}
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) void releaseActiveIntent();
    onOpenChange(nextOpen);
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
              />
            </Dialog.Overlay>

            <Dialog.Content asChild forceMount>
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="fixed inset-0 z-[60] p-0"
              >
                {/* Top brand bar (desktop fixed), hidden on mobile */}
                <div className="hidden md:flex absolute top-0 left-0 right-0 items-center justify-start px-6 py-4">
                  <img src="/Logo/TROULY-logo-brown.png" alt="Trouly" className="h-7 w-auto" />
                </div>
                {mode === 'pay' ? (
                  <div className="w-full h-full grid grid-cols-1 md:grid-cols-2 bg-white">

                  {(
                    <div className="px-4 py-5 pb-8 sm:px-10 sm:py-10 md:border-r md:border-gray-200 overflow-y-auto">
                      <div className="w-full h-full pt-2 md:pt-14">
                        <div className="w-full max-w-md mx-auto">
                          {/* Mobile brand bar (scrolls away) */}
                          <div className="md:hidden mb-1">
                            <img src="/Logo/TROULY-logo-brown.png" alt="Trouly" className="h-6 w-auto" />
                          </div>
                          <div className="border-b border-gray-200 md:hidden mb-2" />
                          {/* Back link under brand bar */}
                          <div className="mb-5">
                            <button
                              type="button"
                              onClick={() => {
                                void releaseActiveIntent();
                                if (onBack) { try { onBack(); } catch {} } else { handleOpenChange(false); }
                              }}
                              className="inline-flex items-center gap-2 text-base sm:text-lg font-medium text-gray-700 hover:text-gray-900"
                            >
                              <ArrowLeft className="h-5 w-5 mr-2" />
                              <span>Terug</span>
                            </button>
                          </div>
                          {/* Summary container (mobile only) */}
                          <div className="md:hidden mb-5 rounded-xl border border-gray-200 bg-gray-50 overflow-hidden">
                            <button
                              type="button"
                              onClick={() => setSummaryOpen((v) => !v)}
                              className="w-full flex items-center justify-between px-4 py-3"
                              aria-expanded={summaryOpen}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <span className="text-sm font-medium text-gray-900">Samenvatting</span>
                                <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform ${summaryOpen ? 'rotate-180' : ''}`} />
                              </span>
                              <span className="text-sm font-bold text-gray-900 whitespace-nowrap">{formatPrice(((feeMode === 'owner_pays' ? baseCents : (totalCents || baseCents)) / 100))}</span>
                            </button>
                            {summaryOpen && (
                              <>
                                <div className="border-t border-gray-200 mt-1 mb-5" />
                                <div className="px-4 pb-4">
                                  {/* Amount + edit + image */}
                                  <div className="flex items-start justify-between gap-4 mb-4">
                                    <div className="shrink-0">
                                      <div className="text-lg font-semibold text-gray-900 truncate">{giftTitle || 'Bijdrage'}</div>
                                      <div className="mt-1 flex items-center gap-2">
                                        <div className="text-2xl font-bold text-gray-900">{formatPrice(baseCents / 100)}</div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            void releaseActiveIntent();
                                            if (onEditAmount) { try { onEditAmount(); } catch {} } else { handleOpenChange(false); }
                                          }}
                                          title="Bedrag wijzigen"
                                          aria-label="Bedrag wijzigen"
                                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:text-[#5E3C44] hover:bg-gray-100"
                                        >
                                          <Pencil className="h-4 w-4" />
                                        </button>
                                      </div>
                                    </div>
                                  {giftImageUrl ? (
                                    <img
                                      src={giftImageUrl}
                                      alt={giftTitle || 'Cadeau'}
                                      className="w-2/5 h-24 object-cover rounded-2xl border border-gray-200 shadow-sm ml-auto"
                                    />
                                  ) : null}
                                  </div>
                                  {/* Message */}
                                  <div className="flex items-center gap-2 mb-1">
                                    <div className="text-lg font-semibold text-gray-900">Boodschap</div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        void releaseActiveIntent();
                                        if (onEditMessage) { try { onEditMessage(); } catch {} } else { handleOpenChange(false); }
                                      }}
                                      title="Boodschap wijzigen"
                                      aria-label="Boodschap wijzigen"
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 hover:text-[#5E3C44] hover:bg-gray-100"
                                    >
                                      <Pencil className="h-4 w-4" />
                                    </button>
                                  </div>
                                  <p className="text-sm text-gray-800 whitespace-pre-line mb-8">{(message || '').trim() || '—'}</p>
                                  {/* Totals */}
                                  <div className="space-y-2 text-sm text-gray-800">
                                    <div className="flex items-center justify-between">
                                      <span>Jullie bijdrage</span>
                                      <span>{formatPrice(baseCents / 100)}</span>
                                    </div>
                                    {feeMode !== 'owner_pays' && (
                                      <div className="flex items-center justify-between">
                                        <span>Servicekosten</span>
                                        <span>{formatPrice((serviceFeeCents || 0) / 100)}</span>
                                      </div>
                                    )}
                                    <div className="border-t border-gray-200 my-5" />
                                    <div className="flex items-center justify-between pt-2 text-base">
                                      <span className="font-semibold">Totaal</span>
                                      <span className="font-bold">{formatPrice(((feeMode === 'owner_pays' ? baseCents : (totalCents || baseCents)) / 100))}</span>
                                    </div>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                          <div className="mb-6">
                            <Dialog.Title className="text-4xl font-semibold text-gray-900">Betaling</Dialog.Title>
                          </div>
                      {/* Payment method selection */}
                      <div className="mb-5">
                        <div className="text-sm md:text-base font-medium text-gray-500 md:text-gray-900 mb-2 md:mb-3">Kies hoe je wilt betalen</div>
                        <div className="flex flex-col gap-3">
                          {pmList.length === 0 ? (
                            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                              Er zijn momenteel geen betaalmethoden beschikbaar voor deze lijst.
                            </div>
                          ) : pmList.slice(0, 6).map((method) => {
                            const isActive = pmType === method;
                            const label = method === 'ideal' ? 'iDEAL' : method === 'bancontact' ? 'Bancontact' : method === 'card' ? 'Creditcard' : (method || 'Stripe');
                            const Icon = method === 'card' ? CreditCard : Banknote;
                            return (
                              <button
                                key={method}
                                type="button"
                                aria-pressed={isActive}
                                onClick={() => setPmType(method)}
                                className={`self-start w-full flex items-center justify-between rounded-2xl border px-4 py-3 text-sm transition ${isActive ? 'border-[#5E3C44] bg-[#5E3C44]/5 text-[#5E3C44] shadow-sm' : 'border-gray-200 bg-white text-gray-800 hover:shadow-md'}`}
                              >
                                <span className="flex items-center gap-3 truncate">
                                  <span className={`inline-flex items-center justify-center h-4 w-4 rounded-full border ${isActive ? 'border-[#5E3C44]' : 'border-gray-400'}`}>
                                    <span className={`block h-2.5 w-2.5 rounded-full ${isActive ? 'bg-[#5E3C44]' : 'bg-transparent'}`} />
                                  </span>
                                  <Icon className="h-4 w-4" />
                                  <span className="truncate">{label}</span>
                                </span>
                                <span className="text-xs text-gray-500 ml-3 hidden sm:inline">Direct en veilig betalen</span>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                      {/* Step 2 heading */}
                      <div className="mb-2 md:mb-3 text-sm md:text-base font-medium text-gray-500 md:text-gray-900">Voer je betaalgegevens in</div>

                      {/* Payment */}
                      {pmType && isPiCreating && (
                        <div className="mb-4 rounded-2xl border border-gray-200 bg-white p-4 animate-pulse">
                          <div className="h-4 w-1/3 bg-gray-200 rounded mb-3" />
                          <div className="h-10 w-full bg-gray-200 rounded" />
                          <p className="mt-3 text-xs text-gray-500">Bezig met laden…</p>
                        </div>
                      )}
                      {pmType && (
                        <GiftPayment
                          key={`pm-${pmType}-${paymentAttempt}`}
                          registryId={registryId}
                          giftId={giftId}
                          baseAmountCents={lockedAmountCents}
                          guestName={guestName}
                          guestEmail={guestEmail}
                          message={message}
                          otherContributors={otherContributors || ''}
                          autoCreate
                          paymentMethodType={pmType}
                          successReturnUrl={successReturnUrl}
                          buttonLabel={`Betaal ${formatPrice(((feeMode === 'owner_pays' ? baseCents : (totalCents || baseCents)) / 100))}`}
                          onClientSecret={(cs) => { setClientSecret(cs); setLastClientSecret(cs); setIsPiCreating(false); }}
                          onIntentCreated={({ clientSecret, paymentIntentId, reservationId }) => {
                            rememberActiveIntent({ clientSecret, paymentIntentId, reservationId });
                          }}
                          onPaymentSuccess={handlePaymentSuccess}
                          onPaymentError={(m) => {
                            // Attempt recovery: if we have a client secret, check PI status via finalize.
                            const recover = async () => {
                              try {
                                const cs = lastClientSecret;
                                if (cs && cs.includes('_secret_')) {
                                  const pi = cs.slice(0, cs.indexOf('_secret_'));
                                  if (pi) {
                                    const res = await fetch('/api/stripe/finalize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentIntentId: pi }) });
                                    const json = await res.json().catch(() => ({}));
                                    if (res.ok && json?.ok === true) { handlePaymentSuccess(); return; }
                                  }
                                }
                              } catch {}
                              setClientSecret(null);
                              setErrorMsg(m || 'Betaling mislukt');
                              setMode('error');
                            };
                            void recover();
                          }}
                        />
                      )}
                      {pmType && (
                        <div className="h-16 sm:h-20" aria-hidden />
                      )}
                      {/* Debug overlay removed */}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Right side summary panel for pay mode */}
                  {(
                      <div className="hidden md:block bg-gray-50 h-full overflow-y-auto px-6 py-8 sm:px-10 sm:py-12">
                        <div className="w-full h-full pt-[18vh]">
                          <div className="w-full max-w-md mx-auto">
                          {/* Top row: amount (editable) on left, image on right */}
                          <div className="flex items-start justify-between gap-4 mb-6">
                            <div className="shrink-0">
                              <div className="text-lg font-semibold text-gray-900 truncate">{giftTitle || 'Bijdrage'}</div>
                              <div className="mt-1 flex items-center gap-2">
                                <div className="text-2xl font-bold text-gray-900">{formatPrice(baseCents / 100)}</div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void releaseActiveIntent();
                                    if (onEditAmount) { try { onEditAmount(); } catch {} } else { handleOpenChange(false); }
                                  }}
                                  title="Bedrag wijzigen"
                                  aria-label="Bedrag wijzigen"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:text-[#5E3C44] hover:bg-gray-100"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                            {giftImageUrl ? (
                              <img
                                src={giftImageUrl}
                                alt={giftTitle || 'Cadeau'}
                                className="w-1/2 h-40 object-cover rounded-2xl border border-gray-200 shadow-sm ml-auto"
                              />
                            ) : null}
                          </div>
                          <div className="flex items-center gap-2 mb-1">
                            <div className="text-lg font-semibold text-gray-900">Boodschap</div>
                            <button
                              type="button"
                              onClick={() => {
                                void releaseActiveIntent();
                                if (onEditMessage) { try { onEditMessage(); } catch {} } else { handleOpenChange(false); }
                              }}
                              title="Boodschap wijzigen"
                              aria-label="Boodschap wijzigen"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 hover:text-[#5E3C44] hover:bg-gray-100"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          </div>
                          <p className="text-sm text-gray-800 whitespace-pre-line mb-6">{(message || '').trim() || '—'}</p>
                          <div className="mt-6">
                            <div className="text-lg font-semibold text-gray-900 mb-2">Samenvatting</div>
                            <div className="space-y-2 text-sm text-gray-800">
                              <div className="flex items-center justify-between">
                                <span>Jullie bijdrage</span>
                                <span>{formatPrice(baseCents / 100)}</span>
                              </div>
                              {feeMode !== 'owner_pays' && (
                                <div className="flex items-center justify-between">
                                  <span>Servicekosten</span>
                                  <span>{formatPrice((serviceFeeCents || 0) / 100)}</span>
                                </div>
                              )}
                              <div className="border-t border-gray-200 my-3" />
                              <div className="flex items-center justify-between pt-1 text-lg">
                                <span className="font-semibold">Totaal te betalen</span>
                                <span className="font-bold">{formatPrice(((feeMode === 'owner_pays' ? baseCents : (totalCents || baseCents)) / 100))}</span>
                              </div>
                            </div>
                          </div>
                          
                        </div>
                      </div>
                    </div>
                  )}
                  </div>
                ) : (
                  <div className="h-full w-full flex items-center justify-center p-4">
                    <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-2xl">
                      <Dialog.Title className="sr-only">Betaling</Dialog.Title>
                  {mode === 'success' && (
                    <div className="px-6 py-6">
                      <div className="mx-auto w-full max-w-2xl rounded-2xl border border-gray-200 bg-white/90 shadow-sm overflow-hidden text-left">
                        {/* Image */}
                        {thanksImageUrl ? (
                           
                          <img
                            src={thanksImageUrl}
                            alt="Bedankje"
                            className="w-full h-56 md:h-64 object-cover"
                            style={{ objectPosition: `${(thanksFocalX * 100).toFixed(2)}% ${(thanksFocalY * 100).toFixed(2)}%` }}
                          />
                        ) : null}

                        <div className="px-6 sm:px-8 py-8">
                          {/* Main message */}
                          <div className="px-2 sm:px-4">
                            <h2 className="text-2xl font-semibold text-gray-900">
                              {thanksTitle || 'Bedankt voor jullie bijdrage'}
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

                          {/* Contribution details */}
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-sm font-medium text-gray-900">{giftTitle || 'Bijdrage'}</span>
                              {isSummaryReady ? (
                                <span className="text-sm font-semibold text-gray-900">{formatPrice((displayHeaderCents || 0) / 100)}</span>
                              ) : null}
                            </div>
                            {isSummaryReady ? (
                              <motion.div
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.25 }}
                                className="rounded-xl border border-stone-200 bg-stone-50 p-5 text-sm text-stone-700 space-y-1 mb-1"
                              >
                                <div className="flex justify-between">
                                  <span>Jullie bijdrage</span>
                                  <span>{formatPrice(displayContributionCents / 100)}</span>
                                </div>
                                {feeMode !== 'owner_pays' && displayServiceCents > 0 && (
                                  <div className="flex justify-between text-stone-500">
                                    <span>Servicekosten</span>
                                    <span>{formatPrice(displayServiceCents / 100)}</span>
                                  </div>
                                )}
                                <div className="flex justify-between font-medium border-t border-stone-200 pt-2 mt-2">
                                  <span>Totaal betaald</span>
                                  <span>{formatPrice(displayTotalCents / 100)}</span>
                                </div>
                              </motion.div>
                            ) : null}
                            {guestEmail && (
                              <p className="text-xs text-stone-400">Bevestiging verzonden naar {guestEmail}</p>
                            )}
                          </div>
                        </div>
                        {/* Debug overlay removed */}
                      </div>

                      <div className="mt-6 flex items-center justify-center">
                        <button
                          className="bg-[#5E3C44] hover:bg-[#4B2F36] text-white rounded-full px-6 py-2 transition-colors"
                          onClick={() => {
                            try {
                              const path = typeof window !== 'undefined' ? window.location.pathname : '';
                              const parts = path.split('/').filter(Boolean);
                              const slug = parts[0] || '';
                              if (!slug) {
                                handleOpenChange(false);
                                return;
                              }
                              const href = `/${slug}/cadeaulijst?reset=1`;
                              if (typeof window !== 'undefined') {
                                window.location.assign(href);
                              } else {
                                handleOpenChange(false);
                              }
                            } catch {
                              handleOpenChange(false);
                            }
                          }}
                        >
                          Terug naar cadeaulijst
                        </button>
                      </div>
                    </div>
                  )}

                  {mode === 'error' && (
                    <div className="px-6 py-8">
                      <div className="mx-auto w-full max-w-2xl rounded-2xl border border-red-100 bg-red-50/70 px-6 py-6 text-left shadow-sm">
                        <div className="flex items-center gap-3">
                          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-red-500 shadow">
                            <AlertTriangle className="h-6 w-6" />
                          </span>
                          <div>
                            <h2 className="text-2xl font-semibold text-gray-900">Betaling niet gelukt</h2>
                            <p className="mt-1 text-sm text-gray-700">De bank heeft de betaling niet bevestigd. Er is geen geld afgeschreven.</p>
                          </div>
                        </div>

                        <div className="mt-6 rounded-xl border border-white bg-white/80 p-5 text-sm text-gray-700">
                          <p className="font-semibold text-gray-900">Wat kun je doen?</p>
                          <ul className="mt-3 list-disc space-y-2 pl-5">
                            <li>Controleer in je bank- of betaalapp of er geen actie meer openstaat.</li>
                            <li>Probeer het opnieuw of kies een andere betaalmethode hieronder.</li>
                            <li>Blijft het misgaan? Neem contact op met {[p1Name, p2Name].filter(Boolean).join(' & ') || 'het bruidspaar'} of mail <a className="underline" href="mailto:contact@trouly.nl">contact@trouly.nl</a>.</li>
                          </ul>
                          {errorMsg && (
                            <p className="mt-4 text-xs text-gray-500">Technische melding: {errorMsg}</p>
                          )}
                        </div>

                        <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              void releaseActiveIntent();
                              setErrorMsg(null);
                              setSuccessBreakdown(null);
                              setClientSecret(null);
                              setIsPiCreating(true);
                              setPaymentAttempt((n) => n + 1);
                              setMode('pay');
                            }}
                            className="w-full rounded-full bg-[#5E3C44] px-6 py-2 text-sm font-semibold text-white transition hover:bg-[#4A2D35] sm:w-auto"
                          >
                            Probeer opnieuw
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void releaseActiveIntent();
                              setErrorMsg(null);
                              setClientSecret(null);
                              setIsPiCreating(false);
                              setPaymentAttempt((n) => n + 1);
                              setMode('pay');
                              setPmType('');
                            }}
                            className="w-full rounded-full border border-gray-200 bg-white px-6 py-2 text-sm font-semibold text-gray-800 transition hover:bg-gray-50 sm:w-auto"
                          >
                            Kies andere methode
                          </button>
                          <Dialog.Close asChild>
                            <button className="w-full rounded-full border border-gray-200 bg-white px-6 py-2 text-sm font-semibold text-gray-600 transition hover:bg-gray-50 sm:w-auto">
                              Sluiten
                            </button>
                          </Dialog.Close>
                        </div>
                      </div>
                    </div>
                  )}
                    </div>
                  </div>
                )}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
