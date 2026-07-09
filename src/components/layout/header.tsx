'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { LogOut, User as UserIcon } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import troulyBrownTransparent from '@/../public/Logo/Logo Trouly BrownTransparant.png';

export function Header() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const supabase = useMemo(() => createSupabaseClient(), []);
  const router = useRouter();

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
      setLoading(false);
    };

    getUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user ?? null);
        setLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, [supabase.auth]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  return (
    <header className="border-b bg-white">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center">
          <Image
            src={troulyBrownTransparent}
            alt="Trouly"
            className="h-10 w-auto origin-left"
            priority
            style={{ transform: 'scale(3)', transformOrigin: 'left center' }}
          />
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden md:flex items-center space-x-6">
          <Link href="/hoe-werkt-het" className="text-gray-600 hover:text-gray-900 transition-colors">
            Hoe werkt het
          </Link>
          <Link href="/ons-verhaal" className="text-gray-600 hover:text-gray-900 transition-colors">
            Ons verhaal
          </Link>
          <Link href="/prijzen" className="text-gray-600 hover:text-gray-900 transition-colors">
            Prijzen
          </Link>
        </nav>

        {/* Right-side actions */}
        <div className="flex items-center gap-4">
          {loading ? (
            <div className="w-8 h-8 bg-gray-200 rounded animate-pulse" />
          ) : user ? (
            <div className="flex items-center space-x-2">
              <Link href="/dashboard">
                <Button variant="ghost" size="sm">
                  <UserIcon className="h-4 w-4 mr-2" />
                  Dashboard
                </Button>
              </Link>
              <Button variant="ghost" size="sm" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <>
              {/* Desktop auth buttons */}
              <div className="hidden md:flex items-center gap-4">
                <Link href="/inloggen">
                  <button className="text-gray-700 text-sm font-medium px-3 py-1 hover:underline hover:bg-gray-100 rounded transition-all">
                    Inloggen
                  </button>
                </Link>
                <Link href="/aanmelden">
                  <button className="bg-[#5E3C44] text-white font-bold rounded-full px-5 py-2 shadow-sm hover:bg-[#4A2D35] transition-colors">
                    Start nu
                  </button>
                </Link>
              </div>

              {/* Mobile menu toggle */}
              <button
                type="button"
                className="md:hidden text-gray-700 text-sm font-medium px-3 py-2 border border-gray-200 rounded-full hover:bg-gray-50"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
              >
                Menu
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mobile full-screen menu */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-white md:hidden flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <Image src={troulyBrownTransparent} alt="Trouly" className="h-8 w-auto" priority />
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="text-3xl text-gray-700 hover:text-gray-900 transition-colors"
              aria-label="Sluit navigatie"
            >
              ×
            </button>
          </div>

          <nav className="flex-1 flex flex-col text-lg mt-2 overflow-y-auto">
            <Link href="/hoe-werkt-het" onClick={() => setMobileOpen(false)} className="px-6 py-5 text-gray-800 hover:bg-gray-50">
              Hoe werkt het
            </Link>
            <Link href="/ons-verhaal" onClick={() => setMobileOpen(false)} className="px-6 py-5 text-gray-800 hover:bg-gray-50">
              Ons verhaal
            </Link>
            <Link href="/prijzen" onClick={() => setMobileOpen(false)} className="px-6 py-5 text-gray-800 hover:bg-gray-50">
              Prijzen
            </Link>

            <div className="border-b border-gray-200 mx-6 my-2" />
            <Link href="/inloggen" onClick={() => setMobileOpen(false)} className="px-6 py-5 text-gray-800 hover:bg-gray-50">
              Inloggen
            </Link>
            <Link href="/aanmelden" onClick={() => setMobileOpen(false)} className="px-6 py-5">
              <span className="inline-block rounded-full bg-[#5E3C44] text-white px-5 py-2 font-semibold">Start nu</span>
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
