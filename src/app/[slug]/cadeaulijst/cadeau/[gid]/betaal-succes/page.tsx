"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { formatPrice } from "@/lib/utils";

export default function BetalingSuccesPage() {
  const params = useParams();
  const search = useSearchParams();
  const router = useRouter();

  const slug = String(params.slug || "");
  const gid = String(params.gid || "");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [giftTitle, setGiftTitle] = useState<string | null>(null);
  const [guestEmail, setGuestEmail] = useState<string | null>(null);
  const [baseCents, setBaseCents] = useState<number>(0);
  const [totalCents, setTotalCents] = useState<number>(0);
  const [netCents, setNetCents] = useState<number>(0);

  const paymentIntentId = useMemo(() => {
    const pi = search?.get("payment_intent");
    if (pi) return pi;
    const cs = search?.get("payment_intent_client_secret");
    if (cs && cs.includes("_secret_")) return cs.slice(0, cs.indexOf("_secret_"));
    return "";
  }, [search]);

  useEffect(() => {
    const finalize = async () => {
      if (!paymentIntentId) { setError("missing_payment_intent"); setLoading(false); return; }
      setLoading(true);
      try {
        const res = await fetch('/api/stripe/finalize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentIntentId }) });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json?.ok !== true) {
          setError(String(json?.error || json?.status || 'finalize_failed'));
          setLoading(false);
          return;
        }
        setGuestEmail(typeof json?.guestEmail === 'string' ? json.guestEmail : null);
        setBaseCents(Number(json?.baseAmountCents || 0));
        setTotalCents(Number(json?.totalCents || 0));
        setNetCents(Number(json?.netCents || 0));
        // Try fetch gift title for nicer summary
        try {
          const resp = await fetch(`/api/gifts/${gid}`);
          const g = await resp.json().catch(() => ({}));
          if (g && typeof g.title === 'string') setGiftTitle(g.title);
        } catch {}
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'unexpected_error');
      } finally {
        setLoading(false);
      }
    };
    finalize();
  }, [paymentIntentId, gid]);

  const goBack = () => { try { router.replace(`/${slug}/cadeaulijst`); } catch {} };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#5E3C44] border-t-transparent" />
          <p className="text-sm text-gray-700">Betaling ontvangen — even geduld…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-red-100 bg-red-50/70 p-6 text-center">
          <h1 className="text-xl font-semibold text-gray-900 mb-1">Betaling niet afgerond</h1>
          <p className="text-sm text-gray-700">{error}</p>
          <button onClick={goBack} className="mt-6 rounded-full bg-[#5E3C44] px-6 py-2 text-sm font-semibold text-white hover:bg-[#4A2D35]">Terug naar cadeaulijst</button>
        </div>
      </div>
    );
  }

  const hasSummary = baseCents >= 5 && totalCents >= 5;

  return (
    <div className="min-h-screen bg-white flex items-center justify-center px-4">
      <div className="w-full max-w-lg rounded-3xl border border-gray-200 bg-white p-8 shadow-sm text-left">
        <div className="text-center mb-4">
          <img src="/Logo/TROULY-logo-brown.png" alt="Trouly" className="h-7 w-auto mx-auto" />
          <h1 className="mt-4 text-2xl font-semibold text-[#3E2C23]">Bedankt voor je bijdrage</h1>
        </div>

        <div className="rounded-xl border border-stone-200 bg-stone-50 p-5 text-sm text-stone-700">
          <div className="flex items-center justify-between mb-2">
            <span className="text-stone-600">{giftTitle || 'Bijdrage'}</span>
            {hasSummary ? <span className="font-semibold text-stone-900">{formatPrice(netCents / 100)}</span> : null}
          </div>
          {hasSummary ? (
            <>
              <div className="flex justify-between">
                <span>Jullie bijdrage</span>
                <span>{formatPrice(netCents / 100)}</span>
              </div>
              <div className="flex justify-between text-stone-500">
                <span>Servicekosten</span>
                <span>{formatPrice(Math.max(totalCents - netCents, 0) / 100)}</span>
              </div>
              <hr className="my-2 border-stone-200" />
              <div className="flex justify-between font-medium">
                <span>Totaal betaald</span>
                <span>{formatPrice(totalCents / 100)}</span>
              </div>
            </>
          ) : (
            <p className="text-stone-600">We verwerken nog je betaling. Je ontvangt zo een bevestiging per e‑mail.</p>
          )}
          {guestEmail && (
            <p className="mt-2 text-xs text-stone-400">Bevestiging verzonden naar {guestEmail}</p>
          )}
        </div>

        <div className="mt-6 text-center">
          <button onClick={goBack} className="rounded-full bg-[#5E3C44] px-6 py-2 text-sm font-semibold text-white hover:bg-[#4A2D35]">Terug naar cadeaulijst</button>
        </div>
      </div>
    </div>
  );
}
