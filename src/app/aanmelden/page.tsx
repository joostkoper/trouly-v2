'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import type { User } from '@supabase/supabase-js';

import { Input } from '@/components/ui/input';
import { createSupabaseClient } from '@/lib/supabase';
// Using canonical table name directly
import troulyBrownTransparent from '@/../public/Logo/Logo Trouly BrownTransparant.png';
import troulyHeaderLogo from '@/../public/Logo/TROULY-logo-brown.png';
import { trackEvent } from '@/lib/analytics';

export default function AanmeldenPage() {
  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const supabase = useMemo(() => createSupabaseClient(), []);
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
    const initialize = async () => {
      const { data } = await supabase.auth.getUser();
      setUser(data.user);
      setLoadingUser(false);

      // If a user is logged in, decide where to send them
      if (data.user) {
        try {
          const { data: couple, error } = await supabase
            .from('registries')
            .select('id, registry_members!inner(user_id, role)')
            .eq('registry_members.user_id', data.user.id)
            .in('registry_members.role', ['owner','editor'])
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (!error && couple) {
            router.push('/mijn-cadeaulijst');
            return;
          }
          router.push('/onboarding');
        } catch {
          // Fallback to onboarding on any error
          router.push('/onboarding');
        }
      }
    };

    initialize();

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        setUser(null);
      }
      if (session?.user) {
        setUser(session.user as User);
      }
    });

    return () => {
      data.subscription.unsubscribe();
    };
  }, [supabase, router]);

  // When authenticated, we redirect in useEffect; don't render legacy forms

  const trimmedEmail = email.trim();
  const hasUppercase = /[A-Z]/.test(password);
  const hasMinLength = password.length >= 8;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;
  const isEmailValid = emailRegex.test(trimmedEmail);
  const isPasswordValid = hasUppercase && hasMinLength;
  const canSubmit = isEmailValid && isPasswordValid;

  const passwordRules = useMemo(() => (
    [
      { label: 'Eén hoofdletter', satisfied: hasUppercase },
      { label: 'Minimaal 8 tekens', satisfied: hasMinLength },
    ]
  ), [hasUppercase, hasMinLength]);

  const handleEmailChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setEmail(value);

    if (!value) {
      event.target.setCustomValidity('Vul een e-mailadres in.');
    } else if (!emailRegex.test(value.trim())) {
      event.target.setCustomValidity('Vul een geldig e-mailadres in.');
    } else {
      event.target.setCustomValidity('');
    }
  };

  const handlePasswordChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setPassword(value);

    if (!value) {
      event.target.setCustomValidity('Vul een wachtwoord in.');
    } else if (!/[A-Z]/.test(value) || value.length < 8) {
      event.target.setCustomValidity('Het wachtwoord voldoet niet aan de vereisten.');
    } else {
      event.target.setCustomValidity('');
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canSubmit || loading) {
      return;
    }

    setLoading(true);
    setMessage('');
    setError('');

    try {
      const normalizedEmail = trimmedEmail;
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) throw error;

      const verificationPayload = data.user?.id
        ? { userId: data.user.id, email: normalizedEmail, redirect: '/auth/verified' }
        : { email: normalizedEmail, redirect: '/auth/verified' };

      try {
        await supabase.auth.updateUser({
          data: {
            ...((data.user?.user_metadata as Record<string, import('@/types').Json> | undefined) || {}),
            trouly_email_verified: false,
          },
        });
      } catch (metaErr) {
        console.error('Failed to flag verification state', metaErr);
      }

      try {
        await fetch('/api/email/couple-verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(verificationPayload),
        });
      } catch (verifyErr) {
        console.error('Verification email failed', verifyErr);
      }

      // With email confirmation disabled, Supabase returns an active session.
      // Fallback: if no session yet, sign in once to establish one.
      if (!data.session) {
        const { error: signInErr } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
        if (signInErr) throw signInErr;
        try {
          await supabase.auth.updateUser({
            data: {
              trouly_email_verified: false,
            },
          });
        } catch (metaErr) {
          console.error('Failed to flag verification state post-login', metaErr);
        }
      }

      try { trackEvent('signup_complete', { method: 'email' }); } catch {}
      router.push('/onboarding');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Er is een fout opgetreden');
    } finally {
      setLoading(false);
    }
  };

  if (loadingUser) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]" />
      </div>
    );
  }

  if (!mounted) {
    return <div className="min-h-screen bg-white" suppressHydrationWarning />;
  }

  return (
    <div className="relative min-h-screen bg-white text-gray-900 flex flex-col">
      {/* Top-left logo for large screens */}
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

      {/* Compact header with logo for small screens */}
      <div className="block lg:hidden bg-white px-4 pt-4">
        <div className="flex items-center">
          <Image src={troulyHeaderLogo} alt="Trouly logo" className="h-8 w-auto mb-12" priority />
        </div>
      </div>

      {/* Centered form, full-screen like login */}
      <div className="flex flex-1 items-start justify-center px-6 pt-0 pb-12 sm:px-12 lg:items-center lg:py-12">
        <div className="w-full max-w-md">
          {user ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]" />
              <p className="mt-4 text-sm text-gray-600">Je wordt doorgestuurd...</p>
            </div>
          ) : (
            <div className="space-y-8">
              <div className="text-center space-y-3">
                <h1 className="text-3xl font-semibold text-gray-900 mt-0">Laten we beginnen</h1>
              </div>

              <form className="space-y-6" onSubmit={handleSubmit}>
                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium text-gray-700">
                    E-mailadres
                  </label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={handleEmailChange}
                    onInvalid={(event) => {
                      const input = event.currentTarget;
                      if (!input.value) {
                        input.setCustomValidity('Vul een e-mailadres in.');
                      } else {
                        input.setCustomValidity('Vul een geldig e-mailadres in.');
                      }
                    }}
                    placeholder="naam@email.nl"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="password" className="text-sm font-medium text-gray-700">
                    Wachtwoord
                  </label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={handlePasswordChange}
                    onInvalid={(event) => {
                      const input = event.currentTarget;
                      if (!input.value) {
                        input.setCustomValidity('Vul een wachtwoord in.');
                      } else {
                        input.setCustomValidity('Het wachtwoord voldoet niet aan de vereisten.');
                      }
                    }}
                    placeholder="••••••••"
                    required
                  />
                  <ul className="flex flex-wrap items-center justify-center gap-4">
                    {passwordRules.map((rule) => (
                      <li
                        key={rule.label}
                        className={clsx(
                          'flex items-center text-sm transition-colors',
                          rule.satisfied ? 'text-[#C9A060]' : 'text-gray-500'
                        )}
                      >
                        <span className="mr-2 text-base leading-none">•</span>
                        <span className={clsx(rule.satisfied && 'line-through')}>
                          {rule.label}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {error && (
                  <div className="rounded-md border border-[#5E3C44] bg-rose-50/50 px-4 py-3 text-sm text-[#5E3C44]">
                    {error}
                  </div>
                )}

                {message && (
                  <div className="rounded-md border border-[#C9A060] bg-[#C9A060]/10 px-4 py-3 text-sm text-[#C9A060]">
                    {message}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!canSubmit || loading}
                  className={clsx(
                    'w-full rounded-full py-3 text-sm font-semibold transition-colors shadow-sm',
                    canSubmit && !loading
                      ? 'bg-[#5E3C44] text-white hover:bg-[#4A2D35] focus-visible:ring-2 focus-visible:ring-[#5E3C44]'
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  )}
                >
                  {loading ? 'Account wordt aangemaakt...' : 'Account aanmaken'}
                </button>
              </form>

              <p className="text-xs text-gray-500 text-center">
                Door verder te gaan ga je akkoord met onze{' '}
                <Link href="/terms" className="underline hover:text-gray-700">
                  Algemene Voorwaarden
                </Link>{' '}
                en ons{' '}
                <Link href="/privacy" className="underline hover:text-gray-700">
                  Privacybeleid
                </Link>
                .
              </p>

              <p className="text-sm text-center text-gray-600">
                Heb je al een account?{' '}
                <Link href="/inloggen" className="text-[#5E3C44] font-medium hover:underline">
                  Inloggen
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
