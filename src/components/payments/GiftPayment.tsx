"use client";

import { useEffect, useState } from 'react';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { loadStripe, Stripe } from '@stripe/stripe-js';

type Props = {
  registryId: string;
  giftId: string;
  baseAmountCents: number;
  guestName: string;
  guestEmail: string;
  message: string;
  otherContributors?: string;
  autoCreate?: boolean;
  onPaymentSuccess?: () => void;
  onPaymentError?: (message: string) => void;
  onClientSecret?: (clientSecret: string) => void;
  onIntentCreated?: (intent: { clientSecret: string; paymentIntentId: string; reservationId: string }) => void;
  paymentMethodType?: string;
  buttonLabel?: string;
  successReturnUrl?: string;
};

function InnerGiftPayment({ registryId, giftId, baseAmountCents, guestEmail, guestName, message, onPaymentSuccess, onPaymentError, buttonLabel, successReturnUrl }: Props) {
  const stripe = useStripe();
  const elements = useElements();
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const onConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setConfirming(true);
    setMsg(null);
    // Build an absolute return URL for Stripe (path-only is invalid)
    let returnUrl: string | undefined;
    if (typeof window !== 'undefined') {
      try {
        if (successReturnUrl && /^https?:\/\//i.test(successReturnUrl)) {
          returnUrl = successReturnUrl;
        } else if (successReturnUrl && successReturnUrl.startsWith('/')) {
          returnUrl = new URL(successReturnUrl, window.location.origin).toString();
        } else {
          returnUrl = window.location.href;
        }
      } catch {
        returnUrl = window.location.href;
      }
    }

    const result = await stripe.confirmPayment({
      elements,
      redirect: 'if_required',
      confirmParams: returnUrl ? { return_url: returnUrl } : undefined,
    });
    setConfirming(false);
    if (result.error) {
      const m = result.error.message || 'Betaling mislukt';
      setMsg(m);
      onPaymentError?.(m);
      return;
    }
    const paymentIntent = result.paymentIntent;
    if (paymentIntent?.status === 'succeeded') {
      try {
        const res = await fetch('/api/stripe/finalize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentIntentId: paymentIntent.id }),
        });
        try {
          type FinalizeResponse = {
            ok?: boolean;
            baseAmountCents?: number;
            totalCents?: number;
            netCents?: number;
          };
          const json = (await res.json().catch(() => ({}))) as FinalizeResponse;
          // Dispatch a finalize result event so the modal can render accurate summary immediately
          if (json && (json.ok === true) && typeof window !== 'undefined') {
            const detail = {
              baseAmountCents: Number(json.baseAmountCents || 0),
              totalCents: Number(json.totalCents || 0),
              netCents: Number(json.netCents || 0),
            };
            window.dispatchEvent(new CustomEvent('trouly:payment-finalized', { detail }));
          }
        } catch {}
      } catch {}
      // Clear per‑tab persisted guest inputs after a successful payment
      try {
        if (typeof window !== 'undefined') {
          const ss = window.sessionStorage;
          ['sess.lastAmountCents','sess.lastGuestName','sess.lastGuestEmail','sess.lastMessage','sess.lastOtherContributors','sess.lastCustomAmount']
            .forEach((k) => { try { ss.removeItem(k); } catch {} });
        }
      } catch {}
      onPaymentSuccess?.();
    } else {
      // For redirect-based flows (e.g., iDEAL), confirmPayment triggers a full redirect instead of returning success here.
      // Avoid showing an error; allow Stripe to redirect and the app to finalize on return.
      setMsg(null);
    }
  };

  return (
    <form onSubmit={onConfirm} className="space-y-4">
      <PaymentElement options={{ layout: 'auto' }} />
      <button
        type="submit"
        disabled={!stripe || confirming}
        className="rounded-full bg-[#5E3C44] px-6 py-2 text-sm font-semibold text-white transition hover:bg-[#4A2D35] disabled:opacity-60"
      >
        {confirming ? 'Bezig…' : (buttonLabel || 'Betaling afronden')}
      </button>
      {msg && <p className="text-sm text-gray-700">{msg}</p>}
      <p className="text-xs text-gray-500">
        Door door te gaan met de betaling ga je akkoord met onze
        {' '}
        <a href="/algemene-voorwaarden" target="_blank" rel="noopener noreferrer" className="underline">Algemene Voorwaarden</a>
        {' '}en heb je ons{' '}
        <a href="/privacybeleid" target="_blank" rel="noopener noreferrer" className="underline">Privacybeleid</a>{' '}gelezen.
      </p>
    </form>
  );
}

export default function GiftPayment(props: Props) {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stripePromise, setStripePromise] = useState<Promise<Stripe | null> | null>(null);
  const [checkoutRequestId] = useState(() => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  });

  useEffect(() => {
    const pk = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    if (pk) setStripePromise(loadStripe(pk));
  }, []);

  useEffect(() => {
    // Only auto-create when we have a sane base amount (>= €0.05) to avoid 1‑cent fallbacks
    if (props.autoCreate && props.baseAmountCents >= 5 && stripePromise && !clientSecret && !creating) {
      // Auto-create the PaymentIntent when arriving on a dedicated payment page
      createIntent();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.autoCreate, props.baseAmountCents, stripePromise, clientSecret, creating]);

  const createIntent = async () => {
    if (creating || clientSecret) return;
    // Guard against accidental creation with invalid/zero amount
    if (!props.baseAmountCents || props.baseAmountCents < 5) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch('/api/stripe/checkout/intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          registryId: props.registryId,
          giftId: props.giftId,
          baseAmountCents: props.baseAmountCents,
          guestName: props.guestName,
          guestEmail: props.guestEmail,
          message: props.message,
          otherContributors: props.otherContributors || null,
          paymentMethodType: props.paymentMethodType || null,
          checkoutRequestId,
        }),
      });
      type CheckoutIntentResponse = {
        clientSecret?: string;
        paymentIntentId?: string;
        reservationId?: string;
        error?: string;
      };
      const json = (await res.json()) as CheckoutIntentResponse;
      if (!res.ok) {
        const msg = json?.error || 'Kon PaymentIntent niet maken';
        setError(msg);
        props.onPaymentError?.(msg);
      } else {
        const cs = typeof json.clientSecret === 'string' ? json.clientSecret : '';
        const paymentIntentId = typeof json.paymentIntentId === 'string' ? json.paymentIntentId : '';
        const reservationId = typeof json.reservationId === 'string' ? json.reservationId : '';
        if (!cs || !paymentIntentId || !reservationId) {
          const msg = 'PaymentIntent mist reserveringsgegevens';
          setError(msg);
          props.onPaymentError?.(msg);
          return;
        }
        setClientSecret(cs);
        props.onClientSecret?.(cs);
        props.onIntentCreated?.({ clientSecret: cs, paymentIntentId, reservationId });
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Netwerkfout';
      setError(message);
    } finally {
      setCreating(false);
    }
  };

  // No adjust: when payment method changes, PaymentModal clears the client secret
  // and we create a fresh PaymentIntent with the selected method.

  if (!stripePromise) {
    return <p className="text-sm text-gray-600">Stripe key ontbreekt.</p>;
  }

  return (
    !clientSecret ? (
      <div className="space-y-3">
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!props.autoCreate && (
          <button
            type="button"
            onClick={createIntent}
            disabled={creating}
            className="rounded-full bg-[#5E3C44] px-6 py-2 text-sm font-semibold text-white transition hover:bg-[#4A2D35] disabled:opacity-60"
          >
            {creating ? 'Even geduld…' : 'Ga verder naar betaling'}
          </button>
        )}
      </div>
    ) : (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <Elements stripe={stripePromise} options={{ clientSecret }}>
          <InnerGiftPayment {...props} />
        </Elements>
      </div>
    )
  );
}
