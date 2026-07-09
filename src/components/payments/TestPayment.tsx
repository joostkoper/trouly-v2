"use client";

import { useEffect, useMemo, useState } from 'react';
import { loadStripe, Stripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { createSupabaseClient } from '@/lib/supabase';

type Props = { registryId?: string };

function CheckoutForm() {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setMessage(null);
    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: 'if_required',
    });
    setSubmitting(false);
    if (error) {
      setMessage(error.message || 'Betaling mislukt');
    } else if (paymentIntent?.status === 'succeeded') {
      setMessage('Betaling gelukt. Controleer de payments tabel.');
    } else {
      setMessage(`Status: ${paymentIntent?.status}`);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <PaymentElement options={{ layout: 'tabs' }} />
      <button
        type="submit"
        disabled={!stripe || submitting}
        className="rounded-full bg-[#5E3C44] px-6 py-2 text-sm font-semibold text-white transition hover:bg-[#4A2D35] disabled:opacity-60"
      >
        {submitting ? 'Bezig...' : 'Bevestig betaling'}
      </button>
      {message && <p className="text-sm text-gray-700">{message}</p>}
    </form>
  );
}

export default function TestPayment({ registryId }: Props) {
  const supabase = useMemo(() => createSupabaseClient(), []);
  const [stripePromise, setStripePromise] = useState<Promise<Stripe | null> | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [amount, setAmount] = useState(500); // default €5,00
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const pk = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    if (pk) setStripePromise(loadStripe(pk));
  }, []);

  const createIntent = async () => {
    setCreating(true);
    setError(null);
    try {
      const { data: s } = await supabase.auth.getSession();
      const token = s?.session?.access_token;
      const res = await fetch('/api/stripe/checkout/intent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({ baseAmountCents: Math.max(1, amount), registryId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || 'Kon PaymentIntent niet maken');
      } else {
        setClientSecret(json.clientSecret);
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Netwerkfout';
      setError(message);
    } finally {
      setCreating(false);
    }
  };

  if (!stripePromise) {
    return <p className="text-sm text-gray-600">Stripe key ontbreekt.</p>;
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <h3 className="text-lg font-semibold text-gray-900">Testbetaling</h3>
      <p className="mt-1 text-sm text-gray-600">Maak een testbetaling naar jullie gekoppelde account.</p>
      <div className="mt-4 flex items-center gap-3">
        <label className="text-sm text-gray-700">Bedrag (centen)</label>
        <input
          type="number"
          min={1}
          value={amount}
          onChange={(e) => setAmount(parseInt(e.target.value || '0', 10))}
          className="w-32 rounded-md border border-gray-300 px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={createIntent}
          disabled={creating}
          className="rounded-full border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
        >
          {creating ? 'Aanmaken…' : 'Maak betaalsessie'}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {clientSecret && (
        <div className="mt-6">
          <Elements stripe={stripePromise} options={{ clientSecret }}>
            <CheckoutForm />
          </Elements>
        </div>
      )}
      <p className="mt-3 text-xs text-gray-500">
        Gebruik testkaart 4242 4242 4242 4242, toekomstig vervaldatum, CVC 123.
      </p>
    </div>
  );
}
