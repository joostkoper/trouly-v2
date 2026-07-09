'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { createSupabaseClient } from '@/lib/supabase';
import troulyBrownTransparent from '@/../public/Logo/Logo Trouly BrownTransparant.png';

const emailRegex = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

export default function WachtwoordVergetenPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const supabase = createSupabaseClient();

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setErrorMessage('');
    setSuccessMessage('');

    const trimmedEmail = email.trim();

    if (!emailRegex.test(trimmedEmail)) {
      setErrorMessage('Vul een geldig e-mailadres in.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        const msg = json?.error === 'no_user_or_link' ? 'Geen account gevonden met dit e‑mailadres.' : 'Versturen mislukt. Probeer het opnieuw.';
        setErrorMessage(msg);
      } else {
        setSuccessMessage('We hebben je een e‑mail gestuurd met instructies om je wachtwoord te resetten.');
        setEmail('');
      }
    } catch {
      setErrorMessage('Er is een fout opgetreden.');
    } finally {
      setLoading(false);
    }
  };

  const isEmailValid = emailRegex.test(email.trim());
  const canSubmit = isEmailValid && !loading;

  return (
    <div className="relative min-h-screen bg-white text-gray-900">
      <Link href="/" className="absolute top-6 left-6 inline-flex">
        <Image
          src={troulyBrownTransparent}
          alt="Trouly"
          className="h-10 w-auto origin-left"
          priority
          style={{ transform: 'scale(3)', transformOrigin: 'left top' }}
        />
      </Link>

      <div className="flex min-h-screen flex-col items-center justify-center px-6 py-16">
        <div className="w-full max-w-lg space-y-8">
          <div className="space-y-4 text-center">
            <h1 className="text-3xl font-semibold">Wachtwoord herstellen</h1>
            <p className="text-sm text-gray-600">
              Vul je e-mailadres in en we sturen je instructies om je wachtwoord te resetten.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">
                E-mailadres
              </label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="naam@email.nl"
                required
              />
            </div>


            {errorMessage && (
              <div className="rounded-md border border-[#5E3C44] bg-rose-50/50 px-4 py-3 text-sm text-[#5E3C44]">
                {errorMessage}
              </div>
            )}

            {successMessage && (
              <div className="rounded-md border border-[#C9A060] bg-[#C9A060]/10 px-4 py-3 text-sm text-[#C9A060]">
                {successMessage}
              </div>
            )}

            <Button
              type="submit"
              disabled={!canSubmit}
              className="w-full rounded-full bg-[#5E3C44] py-3 px-4 text-white font-semibold shadow transition-colors hover:bg-[#4B2F35] disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500 disabled:hover:bg-gray-300"
            >
              {loading ? 'Even geduld...' : 'Stuur resetlink'}
            </Button>

          </form>
        </div>
      </div>
    </div>
  );
}
