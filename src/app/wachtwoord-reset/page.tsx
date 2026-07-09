"use client";

import { useEffect, useState } from 'react';
import { createSupabaseClient } from '@/lib/supabase';
import Link from 'next/link';
import Image from 'next/image';
import troulyBrownTransparent from '@/../public/Logo/Logo Trouly BrownTransparant.png';
import troulyHeaderLogo from '@/../public/Logo/TROULY-logo-brown.png';

export default function WachtwoordResetPage() {
  const supabase = createSupabaseClient();
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<'idle'|'updating'|'success'|'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const hasUppercase = /[A-Z]/.test(password);
  const hasMinLength = password.length >= 8;
  const passwordRules = [
    { label: 'Eén hoofdletter', ok: hasUppercase },
    { label: 'Minimaal 8 tekens', ok: hasMinLength },
  ];

  useEffect(() => {
    // Attempt to set session from URL fragment if provided (access_token, refresh_token)
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    const sp = new URLSearchParams((hash || '').replace(/^#/, ''));
    const type = sp.get('type');
    const access = sp.get('access_token');
    const refresh = sp.get('refresh_token');
    const init = async () => {
      try {
        if (type === 'recovery' && access && refresh) {
          await supabase.auth.setSession({ access_token: access, refresh_token: refresh });
        }
      } catch { /* ignore */ }
      setReady(true);
    };
    void init();
  }, [supabase]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!password || !(hasUppercase && hasMinLength)) { setError('Het wachtwoord voldoet niet aan de vereisten.'); return; }
    if (password !== confirm) { setError('Wachtwoorden komen niet overeen.'); return; }
    setStatus('updating');
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setStatus('success');
    } catch (err: unknown) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Bijwerken mislukt. Probeer opnieuw.');
    }
  };

  if (!ready) {
    return (
      <div className="relative min-h-screen bg-white flex flex-col p-6">
        <Link href="/" className="absolute top-6 left-6 hidden lg:inline-flex">
          <Image
            src={troulyBrownTransparent}
            alt="Trouly"
            className="h-10 w-auto origin-left"
            priority
            style={{ transform: 'scale(3)', transformOrigin: 'left top' }}
          />
        </Link>
        <div className="block lg:hidden bg-white px-0 pt-0">
          <div className="flex items-center">
            <Image src={troulyHeaderLogo} alt="Trouly logo" className="h-8 w-auto mb-12" priority />
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]" />
        </div>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="relative min-h-screen bg-white flex flex-col p-6">
        <Link href="/" className="absolute top-6 left-6 hidden lg:inline-flex">
          <Image
            src={troulyBrownTransparent}
            alt="Trouly"
            className="h-10 w-auto origin-left"
            priority
            style={{ transform: 'scale(3)', transformOrigin: 'left top' }}
          />
        </Link>
        <div className="block lg:hidden bg-white px-0 pt-0">
          <div className="flex items-center">
            <Image src={troulyHeaderLogo} alt="Trouly logo" className="h-8 w-auto mb-12" priority />
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="max-w-md w-full rounded-2xl border border-gray-200 bg-white p-6 shadow-sm text-center">
            <h1 className="text-xl font-semibold text-gray-900">Wachtwoord bijgewerkt</h1>
            <p className="mt-2 text-gray-600">Je kunt nu inloggen met je nieuwe wachtwoord.</p>
            <div className="mt-4">
              <Link href="/inloggen" className="inline-block rounded-full bg-[#5E3C44] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4A2D35]">Inloggen</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-white flex flex-col p-6">
      <Link href="/" className="absolute top-6 left-6 hidden lg:inline-flex">
        <Image
          src={troulyBrownTransparent}
          alt="Trouly"
          className="h-10 w-auto origin-left"
          priority
          style={{ transform: 'scale(3)', transformOrigin: 'left top' }}
        />
      </Link>
      <div className="block lg:hidden bg-white px-0 pt-0">
        <div className="flex items-center">
          <Image src={troulyHeaderLogo} alt="Trouly logo" className="h-8 w-auto mb-12" priority />
        </div>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="max-w-md w-full rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-gray-900 mb-1">Nieuw wachtwoord kiezen</h1>
          <p className="text-sm text-gray-600 mb-4">Vul je nieuwe wachtwoord in en bevestig.</p>
          {error && <div className="mb-3 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
          <form onSubmit={onSubmit} className="space-y-3">
            <div>
              <label className="text-sm font-medium text-gray-700">Nieuw wachtwoord</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#5E3C44] focus:ring-[#5E3C44]"
                placeholder="••••••••"
              />
              <ul className="mt-2 flex flex-wrap items-center gap-4">
                {passwordRules.map(rule => (
                  <li key={rule.label} className={`text-xs ${rule.ok ? 'text-[#C9A060]' : 'text-gray-500'}`}>
                    <span className="mr-1">•</span>
                    <span className={rule.ok ? 'line-through' : ''}>{rule.label}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">Bevestig wachtwoord</label>
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#5E3C44] focus:ring-[#5E3C44]" placeholder="••••••••" />
            </div>
            <button type="submit" disabled={status==='updating'} className={`w-full rounded-full px-4 py-2 text-sm font-semibold text-white ${status==='updating' ? 'bg-[#5E3C44]/70' : 'bg-[#5E3C44] hover:bg-[#4A2D35]'}`}>
              {status==='updating' ? 'Bijwerken…' : 'Wachtwoord opslaan'}
            </button>
          </form>
          <p className="mt-4 text-xs text-gray-500">Problemen? Mail <a className="underline" href="mailto:contact@trouly.nl">contact@trouly.nl</a></p>
        </div>
      </div>
    </div>
  );
}
