'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';

export function VerifiedClient() {
  const params = useSearchParams();
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseClient(), []);

  const status = params?.get('verify');

  useEffect(() => {
    const onSuccess = async () => {
      try {
        try {
          const ch = new BroadcastChannel('trouly:user-events');
          ch.postMessage({ type: 'user_verified', ts: Date.now() });
          ch.close();
        } catch {}
        try {
          localStorage.setItem('trouly:user-events', JSON.stringify({ type: 'user_verified', ts: Date.now() }));
          setTimeout(() => { try { localStorage.removeItem('trouly:user-events'); } catch {} }, 200);
        } catch {}
        await supabase.auth.refreshSession();
        await supabase.auth.getUser();
      } catch {}
    };
    if (status === 'success') onSuccess();
  }, [status, supabase]);

  const heading = status === 'success'
    ? 'Je e‑mail is bevestigd'
    : status === 'failed'
      ? 'Verificatie mislukt'
      : status === 'missing-token'
        ? 'Verificatie niet mogelijk'
        : 'Email verificatie';

  const description = status === 'success'
    ? 'Je kunt dit tabblad sluiten. Als je Trouly al open had in een ander tabblad, is je status daar zojuist bijgewerkt.'
    : status === 'failed'
      ? 'De link is ongeldig of verlopen. Vraag een nieuwe verificatie‑mail aan vanuit je account.'
      : status === 'missing-token'
        ? 'Er ontbrak een verificatietoken. Probeer het opnieuw via een nieuwe e‑mail.'
        : 'Even geduld...';

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-gray-200 p-6 text-center">
        <h1 className="text-xl font-semibold text-gray-900">{heading}</h1>
        <p className="mt-2 text-gray-600">{description}</p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="rounded-full bg-[#5E3C44] text-white px-4 py-2 text-sm font-semibold hover:bg-[#4A2D35]"
          >
            Naar dashboard
          </Link>
          <button
            type="button"
            onClick={() => router.back()}
            className="rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50"
          >
            Terug
          </button>
        </div>
      </div>
    </div>
  );
}

