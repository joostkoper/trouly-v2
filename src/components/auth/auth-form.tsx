'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface AuthFormProps {
  mode: 'sign-in' | 'sign-up';
  onModeChange: (mode: 'sign-in' | 'sign-up') => void;
}

export function AuthForm({ mode, onModeChange }: AuthFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const supabase = createSupabaseClient();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      if (mode === 'sign-up') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) throw error;
        try {
          await supabase.auth.updateUser({
            data: {
              ...((data?.user?.user_metadata as Record<string, import('@/types').Json> | undefined) || {}),
              trouly_email_verified: false,
            },
          });
        } catch (metaErr) {
          console.error('Failed to flag verification state', metaErr);
        }
        const verificationPayload = data?.user?.id
          ? { userId: data.user.id, email, redirect: '/auth/verified' }
          : { email, redirect: '/auth/verified' };
        try {
          await fetch('/api/email/couple-verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(verificationPayload),
          });
        } catch (verifyErr) {
          console.error('Verification email failed', verifyErr);
        }
        setMessage('Controleer je e-mail voor de bevestigingslink!');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;

        // Redirect to dashboard after successful login
        router.push('/dashboard');
      }
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : 'Er is een fout opgetreden');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>
          {mode === 'sign-in' ? 'Inloggen' : 'Account aanmaken'}
        </CardTitle>
        <CardDescription>
          {mode === 'sign-in'
            ? 'Log in op je Trouly account'
            : 'Maak een account aan om te beginnen'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium">
              E-mailadres
            </label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="je@email.nl"
              required
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="password" className="text-sm font-medium">
              Wachtwoord
            </label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>
          {message && (
            <div className="text-sm text-[#5E3C44] bg-red-50 p-3 rounded-md">
              {message}
            </div>
          )}
          <Button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#5E3C44] py-3 px-4 text-white font-semibold shadow transition-colors hover:bg-[#4B2F35] disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500 disabled:hover:bg-gray-300"
          >
            {loading
              ? 'Even geduld...'
              : mode === 'sign-in'
              ? 'Inloggen'
              : 'Account aanmaken'}
          </Button>
        </form>
        <div className="mt-4 text-center text-sm">
          {mode === 'sign-in' ? (
            <Link href="/aanmelden" className="font-medium text-[#C9A060] hover:text-[#a88448]">
              Nog geen account? Maak er een aan
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => onModeChange('sign-in')}
              className="font-medium text-[#C9A060] hover:text-[#a88448]"
            >
              Al een account? Log in
            </button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
