'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { createSupabaseClient } from '@/lib/supabase';
// Using canonical table name directly
import troulyBrownTransparent from '@/../public/Logo/Logo Trouly BrownTransparant.png';
import troulyHeaderLogo from '@/../public/Logo/TROULY-logo-brown.png';

export default function LoginPage() {
  const [mounted, setMounted] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const supabase = createSupabaseClient();
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  const toDutchAuthError = (err: unknown): string => {
    const fallback = 'Er is iets misgegaan. Probeer het opnieuw.';
    if (!(err instanceof Error)) return fallback;
    const m = (err.message || '').toLowerCase();
    if (m.includes('invalid login credentials') || m.includes('invalid email or password')) {
      return 'Onjuiste inloggegevens. Controleer je e‑mail en wachtwoord.';
    }
    if (m.includes('email not confirmed')) {
      return 'Bevestig je e‑mail om in te loggen.';
    }
    return fallback;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setErrorMessage('');

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        throw error;
      }

      // After login, check if user has a registry (membership); if not, go to onboarding
      const { data: userRes } = await supabase.auth.getUser();
      const user = userRes.user;
      if (user) {
        const { data: couple, error: coupleErr } = await supabase
          .from('registries')
          .select('id, registry_members!inner(user_id, role)')
          .eq('registry_members.user_id', user.id)
          .in('registry_members.role', ['owner','editor'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!coupleErr && couple) {
          router.push('/mijn-cadeaulijst');
        } else {
          router.push('/onboarding');
        }
      } else {
        router.push('/onboarding');
      }
    } catch (error) {
      setErrorMessage(toDutchAuthError(error));
    } finally {
      setLoading(false);
    }
  };

  if (!mounted) {
    return <div className="min-h-screen bg-white" suppressHydrationWarning />;
  }

  return (
    <div className="relative min-h-screen bg-white text-gray-900 flex flex-col">
      <Link
        href="/"
        className="absolute top-6 left-6 hidden lg:inline-flex"
      >
        <Image
          src={troulyBrownTransparent}
          alt="Trouly"
          className="h-10 w-auto origin-left"
          priority
          style={{ transform: 'scale(3)', transformOrigin: 'left top' }}
        />
      </Link>

      <div className="block lg:hidden bg-white px-4 pt-4">
        <div className="flex items-center">
          <Image src={troulyHeaderLogo} alt="Trouly logo" className="h-8 w-auto mb-12" priority />
        </div>
      </div>

      <div className="flex flex-1 items-start justify-center px-6 pt-0 pb-12 sm:px-12 lg:items-center lg:py-12">
        <div className="w-full max-w-md space-y-8">
          <div className="space-y-3 text-center">
            <h1 className="text-3xl font-semibold mt-0">Log in op TROULY</h1>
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

            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <label htmlFor="password" className="text-sm font-medium">
                  Wachtwoord
                </label>
                <Link
                  href="/wachtwoord-vergeten"
                  className="text-xs text-[#C9A060] hover:underline"
                >
                  Wachtwoord vergeten?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                required
              />
            </div>

            {errorMessage && (
              <div className="rounded-md border border-[#5E3C44] bg-rose-50/50 px-4 py-3 text-sm text-[#5E3C44]">
                {errorMessage}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#5E3C44] py-3 px-4 text-white font-semibold shadow transition-colors hover:bg-[#4B2F35] disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500 disabled:hover:bg-gray-300"
            >
              {loading ? 'Even geduld...' : 'Inloggen'}
            </Button>
          </form>

          <p className="text-center text-sm text-gray-800">
            Nog geen account?{' '}
            <Link href="/aanmelden" className="font-bold text-[#C9A060] underline hover:text-[#a88448]">
              Maak er één aan
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
