"use client";

import { motion } from "framer-motion";
import { X, Globe, Gift, Mail, CreditCard, Lock, Sparkles, Check, Info } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { saveRegistryVisibility } from '@/lib/registry-visibility-client';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';

type Registry = {
  id: string;
  ownerEmail?: string | null;
  is_public?: boolean | null;
};

function createClientRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export default function RegistryActivation({ registry, onClose }: { registry: Registry; onClose?: () => void }) {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [step, setStep] = useState<'intro'|'payment'|'failed'|'success'>(registry.is_public ? 'success' : 'intro');
  const [discountCode, setDiscountCode] = useState('');
  const [amountCents, setAmountCents] = useState(5900);
  const [activationRequestId, setActivationRequestId] = useState(createClientRequestId);

  const router = useRouter();
  const stripePromise = useMemo(() => {
    const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY as string | undefined;
    return key ? loadStripe(key) : null;
  }, []);

  const finalizeActivation = useCallback(async (paymentIntentId: string) => {
    const res = await fetch('/api/activation-finalize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ registryId: registry.id, paymentIntentId }),
    });
    if (!res.ok) {
      throw new Error('Activation could not be verified');
    }
    return res.json() as Promise<{ activated: boolean }>;
  }, [registry.id]);

  const startInlinePayment = async () => {
    try {
      // Clean stale Stripe query params from previous attempts before creating a new PI
      try {
        const url = new URL(window.location.href);
        const sp = url.searchParams;
        let changed = false;
        ['payment_intent', 'payment_intent_client_secret', 'redirect_status'].forEach((k) => {
          if (sp.has(k)) { sp.delete(k); changed = true; }
        });
        if (changed) {
          const next = url.pathname + (sp.toString() ? `?${sp.toString()}` : '');
          router.replace(next, { scroll: false });
        }
      } catch {}
      const res = await fetch('/api/activation-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registryId: registry.id, userEmail: registry.ownerEmail, discountCode, activationRequestId }),
      });
      if (!res.ok) throw new Error('Failed to initialize payment');
      const { clientSecret: cs, amount, free } = await res.json();
      if (typeof amount === 'number') setAmountCents(amount);
      if (free === true) {
        setClientSecret(null);
        setStep('success');
        return;
      }
      if (cs) {
        setClientSecret(cs);
        setStep('payment');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const options = clientSecret
    ? {
        clientSecret,
        appearance: { theme: 'flat' as const },
      }
    : undefined;

  // Check PI status after redirect to determine outcome
  useEffect(() => {
    const checkPI = async () => {
      try {
        if (!clientSecret || (step !== 'payment' && step !== 'failed')) return;
        const s = await stripePromise;
        if (!s) return;
        const { paymentIntent } = await s.retrievePaymentIntent(clientSecret);
        const status = paymentIntent?.status;
        if (status === 'succeeded' && paymentIntent?.id) {
          await finalizeActivation(paymentIntent.id);
          setStep('success');
          return;
        }
        // Only consider hard failure states here. "requires_payment_method" is expected before user submits.
        if (status === 'canceled') {
          setStep('failed');
          return;
        }
        // For statuses like "requires_payment_method" or "requires_confirmation", remain on the current step.
      } catch {}
    };
    void checkPI();
  }, [clientSecret, finalizeActivation, step, stripePromise]);

  // On mount: detect Stripe return params once, set initial step/clientSecret, then clean the URL to avoid hydration flicker
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const sp = url.searchParams;
      const cs = sp.get('payment_intent_client_secret');
      const redirectStatus = sp.get('redirect_status');

      if (cs) setClientSecret(cs);

      if (registry.is_public) {
        setStep('success');
      } else if (cs) {
        if (redirectStatus === 'failed' || redirectStatus === 'canceled') {
          setStep('failed');
        } else {
          setStep('payment');
        }
      }

      let changed = false;
      ['payment_intent', 'payment_intent_client_secret', 'redirect_status', 'retest'].forEach((k) => {
        if (sp.has(k)) { sp.delete(k); changed = true; }
      });
      if (changed) {
        const next = url.pathname + (sp.toString() ? `?${sp.toString()}` : '');
        router.replace(next, { scroll: false });
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`relative bg-white rounded-2xl shadow-2xl p-4 sm:p-6 md:p-8 text-center w-full mx-auto max-w-lg sm:max-w-xl md:max-w-2xl max-h-[85vh] overflow-y-auto overscroll-contain ${step === 'success' ? 'space-y-6' : ''}`}
    >
      {onClose && (
        <button
          onClick={onClose}
          aria-label="Sluiten"
          className="absolute top-4 right-4 p-2 rounded-full text-neutral-600 hover:bg-black/5"
        >
          <X className="h-5 w-5" />
        </button>
      )}

      {step === 'intro' && (
        <>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#3E2C23] mb-2">Jullie Trouly-lijst is bijna klaar</h2>
          <p className="text-neutral-600 mb-6 sm:mb-8">Activeer jullie Trouly-lijst en laat familie en vrienden bijdragen aan jullie reis of huwelijksdroom.</p>

          <div className="flex justify-center items-end gap-2 mb-2">
            <p className="text-neutral-400 line-through text-sm sm:text-base md:text-lg">€109,00</p>
            <p className="text-4xl sm:text-5xl font-bold text-[#6E4B3A]">{new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amountCents/100)}</p>
          </div>
          <div className="mb-6 sm:mb-8">
            <span className="inline-block border border-neutral-300 rounded-full px-3 py-1 text-xs text-neutral-600">
              Eenmalige activatie
            </span>
          </div>
          {/* Features grid stays only on intro */}
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8 text-sm text-neutral-600">
            <div className="border rounded-xl p-4 text-left">
              <Gift className="h-5 w-5 text-neutral-600 mb-2" />
              <p className="font-medium text-[#3E2C23]">Cadeaus</p>
              <p className="text-xs text-neutral-600 mt-1">Ontvang bijdragen voor jullie droomreis.</p>
            </div>
            <div className="border rounded-xl p-4 text-left">
              <CreditCard className="h-5 w-5 text-neutral-600 mb-2" />
              <p className="font-medium text-[#3E2C23]">Eenvoudig</p>
              <p className="text-xs text-neutral-600 mt-1">Betalen met iDEAL of creditcard.</p>
            </div>
            <div className="border rounded-xl p-4 text-left">
              <Lock className="h-5 w-5 text-neutral-600 mb-2" />
              <p className="font-medium text-[#3E2C23]">Veilig</p>
              <p className="text-xs text-neutral-600 mt-1">Verwerkt via Stripe met bescherming.</p>
            </div>
            <div className="border rounded-xl p-4 text-left">
              <Mail className="h-5 w-5 text-neutral-600 mb-2" />
              <p className="font-medium text-[#3E2C23]">Bedankje</p>
              <p className="text-xs text-neutral-600 mt-1">Na elke bijdrage een warm bericht.</p>
            </div>
          </div>

          <p className="text-sm text-neutral-600 mb-6 sm:mb-8">
            Steeds meer koppels gebruiken Trouly om hun belevenissen te delen met familie en vrienden.
          </p>

          <button onClick={startInlinePayment} className="w-full sm:w-auto bg-[#6E4B3A] hover:bg-[#5a3e2e] text-white font-medium py-3 px-6 rounded-xl mb-3 sm:mb-4">
            Activeer voor {new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amountCents/100)}
          </button>

          <p className="text-xs text-neutral-500 mb-8 flex items-center justify-center gap-1">
            <Lock className="h-3.5 w-3.5" /> Veilige betaling via Stripe
          </p>

          <div className="text-xs text-neutral-500 border rounded-xl p-3 leading-relaxed font-semibold">
            Bij elke bijdrage aan jullie cadeaulijst worden 3,5% transactiekosten gerekend, veilig verwerkt via Stripe. Dit dekt beveiligde betalingen, fraudebescherming en een zorgeloze afhandeling.
          </div>
        </>
      )}

      {step === 'failed' && (
        <>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#3E2C23] mb-2">Betaling niet voltooid</h2>
          <p className="text-neutral-600 mb-4">Je hebt de betaling geannuleerd of er is iets misgegaan. Geen zorgen — je hebt niets betaald.</p>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 text-left p-4 mb-6">
            <p className="text-sm font-medium text-neutral-800 mb-2">Veelvoorkomende oorzaken</p>
            <ul className="list-disc pl-5 text-sm text-neutral-700 space-y-1">
              <li>Onderbreking tijdens iDEAL of 3D Secure bevestiging</li>
              <li>Weigering door bank of onvoldoende saldo</li>
              <li>Onvolledige betaalgegevens</li>
            </ul>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto">
            <button
              onClick={() => setStep('payment')}
              className="rounded-xl bg-[#6E4B3A] hover:bg-[#5a3e2e] text-white py-3 font-medium"
            >
              Probeer opnieuw
            </button>
            <button
              onClick={() => { if (onClose) onClose(); else router.replace('/mijn-cadeaulijst'); }}
              className="rounded-xl border border-neutral-300 text-neutral-800 py-3 font-medium hover:bg-neutral-50"
            >
              Terug naar cadeaulijst
            </button>
          </div>
          <p className="text-xs text-neutral-500 mt-4">Hulp nodig? Mail ons op <a href="mailto:contact@trouly.nl" className="underline">contact@trouly.nl</a>.</p>
        </>
      )}

      {step === 'payment' && stripePromise && options && (
        <Elements stripe={stripePromise} options={options} key={clientSecret || 'pi'}>
            <PaymentStep
            onSuccess={async (paymentIntentId) => {
              await finalizeActivation(paymentIntentId);
              setStep('success');
            }}
            clientSecret={clientSecret!}
            amountCents={amountCents}
            onApplyDiscount={async (code: string) => {
              try {
                const nextRequestId = createClientRequestId();
                setActivationRequestId(nextRequestId);
                const res = await fetch('/api/activation-intent', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ registryId: registry.id, userEmail: registry.ownerEmail, discountCode: code, activationRequestId: nextRequestId }),
                });
                if (!res.ok) return false;
                const { clientSecret: cs, amount, free } = await res.json();
                if (free === true) {
                  setAmountCents(0);
                  setDiscountCode(code);
                  setStep('success');
                  return true;
                }
                const base = 5900;
                const applied = typeof amount === 'number' && amount < base;
                if (applied) {
                  setAmountCents(amount);
                  if (cs) setClientSecret(cs);
                  setDiscountCode(code);
                  return true;
                }
                return false;
              } catch {
                return false;
              }
            }}
          />
        </Elements>
      )}

      {step === 'success' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
        >
          {/* Top row: grey check + caption */}
          <div className="flex items-center justify-center gap-3 mb-6">
            <div className="p-2 rounded-full border border-neutral-300 text-neutral-600">
              <Check className="h-5 w-5" />
            </div>
            <span className="text-2xl font-semibold text-[#3E2C23]">Betaling Gelukt!</span>
          </div>

          <p className="text-left text-neutral-600 mb-10">Alles is geregeld. Jullie Trouly-lijst is klaar om gedeeld te worden met familie en vrienden.</p>
          <p className="text-left text-neutral-600 mb-10">Bekijk de lijst gerust nog even voordat jullie deze openbaar maken. Voeg eventueel nieuwe cadeaus toe of pas de instellingen aan. Alles blijft flexibel en helemaal van jullie.</p>

          {/* Social proof removed per request */}

          {/* CTAs */}
          <div className="space-y-3 max-w-sm mx-auto mt-10 sm:mt-12">
            <MakePublicButton registryId={registry.id} onDone={() => (onClose ? onClose() : router.push('/mijn-cadeaulijst'))} />
            <button
              onClick={() => (onClose ? onClose() : router.push('/mijn-cadeaulijst'))}
              className="w-full inline-block text-center text-[#6E4B3A] underline text-sm hover:opacity-80"
            >
              Bekijk jullie lijst eerst
            </button>
          </div>

          <div className="mt-6 flex items-start gap-2 text-xs text-neutral-600 text-left">
            <Info className="h-4 w-4 mt-0.5" />
            <span>Ook na het openbaar maken kunnen jullie cadeaus of instellingen nog op elk moment aanpassen.</span>
          </div>

        </motion.div>
      )}
    </motion.div>
  );
}

function MakePublicButton({ registryId, onDone }: { registryId: string; onDone: () => void }) {
  const [saving, setSaving] = useState(false);
  const [blocked, setBlocked] = useState<string[] | null>(null);
  return (
    <div className="space-y-3">
      <button
        onClick={async () => {
          if (saving) return;
          try {
            setSaving(true);
            setBlocked(null);
            const result = await saveRegistryVisibility(registryId, true);
            if (!result.ok) {
              setBlocked(result.missing?.length ? result.missing : ['Publiceren mislukt. Probeer het opnieuw.']);
              return;
            }
            onDone();
          } finally {
            setSaving(false);
          }
        }}
        disabled={saving}
        className={`w-full bg-[#6E4B3A] text-white py-3 rounded-xl font-medium ${saving ? 'opacity-80 cursor-not-allowed' : 'hover:bg-[#5a3e2e]'}`}
      >
        {saving ? 'Bezig met publiceren…' : 'Maak lijst openbaar'}
      </button>
      {blocked && (
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-left">
          <p className="text-sm font-medium text-neutral-800 mb-1">Rond eerst deze stappen af:</p>
          <ul className="text-sm text-neutral-700 list-disc pl-5 space-y-1">
            {blocked.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function PaymentStep({ onSuccess, clientSecret, amountCents, onApplyDiscount }: { onSuccess: (paymentIntentId: string) => Promise<void>; clientSecret: string; amountCents: number; onApplyDiscount: (code: string) => Promise<boolean> }) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDiscount, setShowDiscount] = useState(false);
  const [code, setCode] = useState('');
  const [applying, setApplying] = useState(false);
  const [discountError, setDiscountError] = useState<string | null>(null);
  const [discountOk, setDiscountOk] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setError(null);
    try {
      const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : (process.env.NEXT_PUBLIC_APP_URL || 'https://www.trouly.nl');
      const returnUrl = `${origin}/mijn-cadeaulijst?overlay=betaling`;
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl },
        redirect: 'if_required',
      });
      if (error) throw new Error(error.message || 'Betaling mislukt.');
      const s = paymentIntent?.status ?? null;
      if (s === 'succeeded' && paymentIntent?.id) {
        await onSuccess(paymentIntent.id);
      } else if (s === 'processing') {
        setError('Je betaling wordt nog verwerkt. Ververs deze pagina zodra je bank de betaling heeft bevestigd.');
      }
    } catch (err) {
      setError('Er ging iets mis. Probeer het opnieuw.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 text-left space-y-6 max-w-[600px] mx-auto">
      <div className="text-center space-y-1">
        <p className="text-sm text-neutral-500">Kies je betaalmethode</p>
        <p className="text-3xl font-bold text-[#6E4B3A]">{new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(amountCents/100)}</p>
        <p className="text-xs text-neutral-500">Veilige betaling via Stripe</p>
      </div>

      <div>
        <PaymentElement options={{ layout: 'accordion' }} key={clientSecret} />
      </div>
      {/* Discount code reveal */}
      <div className="text-left">
        {!showDiscount ? (
          <button
            type="button"
            onClick={() => { setShowDiscount(true); setDiscountError(null); setDiscountOk(false); }}
            className="text-xs text-neutral-600 underline hover:opacity-80"
          >
            Heb je een kortingscode?
          </button>
        ) : (
          <div className="mt-2 flex items-center gap-2">
            <input
              type="text"
              value={code}
              onChange={(e) => { setCode(e.target.value); setDiscountError(null); setDiscountOk(false); }}
              placeholder="Bijv. TROULY50"
              className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-[#6E4B3A] focus:ring-[#6E4B3A]"
            />
            <button
              type="button"
              onClick={async () => {
                setApplying(true);
                setDiscountError(null);
                try {
                  const ok = await onApplyDiscount(code.trim());
                  if (!ok) { setDiscountError('Ongeldige code.'); setDiscountOk(false); }
                  else { setDiscountOk(true); }
                } finally {
                  setApplying(false);
                }
              }}
              disabled={applying || !code.trim()}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${applying ? 'bg-[#6E4B3A]/70 text-white' : 'bg-[#6E4B3A] text-white hover:bg-[#5a3e2e]'}`}
            >
              {applying ? 'Toepassen…' : 'Toepassen'}
            </button>
          </div>
        )}
        {discountError && <p className="mt-2 text-xs text-red-600">{discountError}</p>}
        {discountOk && !discountError && <p className="mt-2 text-xs text-emerald-600">Kortingscode toegepast</p>}
      </div>
      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
      <button
        type="submit"
        disabled={!stripe || submitting}
        className={`w-full rounded-xl py-3 font-medium text-white ${submitting ? 'bg-[#6E4B3A]/70' : 'bg-[#6E4B3A] hover:bg-[#5a3e2e]'}`}
      >
        {submitting ? 'Betaling verwerken…' : 'Betaal en activeer'}
      </button>
      <p className="text-xs text-neutral-500 mt-2 flex items-center gap-1"><Lock className="h-3.5 w-3.5" /> Veilige betaling via Stripe</p>
    </form>
  );
}
