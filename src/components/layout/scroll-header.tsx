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

interface ScrollHeaderProps {
  transparent?: boolean;
  scrollThreshold?: number;
}

export function ScrollHeader({
  transparent = false,
  scrollThreshold = 100
}: ScrollHeaderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const supabase = useMemo(() => createSupabaseClient(), []);
  const router = useRouter();

  useEffect(() => {
    if (!transparent) return;

    const handleScroll = () => {
      setScrolled(window.scrollY > scrollThreshold);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [transparent, scrollThreshold]);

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

  // Determine header styling based on scroll state
  const headerClasses = transparent
    ? scrolled
      ? "fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-sm shadow-lg border-b transition-all duration-300"
      : "fixed top-0 left-0 right-0 z-50 bg-transparent transition-all duration-300"
    : "border-b bg-white";

  const linkClasses = transparent
    ? scrolled
      ? "text-gray-600 hover:text-gray-900"
      : "text-white/80 hover:text-white"
    : "text-gray-600 hover:text-gray-900";

  return (
    <header className={headerClasses}>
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

        <nav className="hidden md:flex items-center space-x-6">
          <Link
            href="/browse"
            className={`${linkClasses} transition-colors duration-300`}
          >
            Lijsten Bekijken
          </Link>
          <Link
            href="/hoe-werkt-het"
            className={`${linkClasses} transition-colors duration-300`}
          >
            Hoe werkt het?
          </Link>
        </nav>

        <div className="flex items-center gap-4">
          {loading ? (
            <div className="w-8 h-8 bg-gray-200 rounded animate-pulse" />
          ) : user ? (
            <div className="flex items-center space-x-2">
              <Link href="/dashboard">
                <Button
                  variant="ghost"
                  size="sm"
                  className={transparent && !scrolled ? "text-white hover:bg-white/10" : ""}
                >
                  <UserIcon className="h-4 w-4 mr-2" />
                  Dashboard
                </Button>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSignOut}
                className={transparent && !scrolled ? "text-white hover:bg-white/10" : ""}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <Link href="/inloggen">
                <button
                  className={
                    transparent && !scrolled
                      ? "text-white text-sm font-medium px-3 py-1 hover:underline hover:bg-white/10 rounded transition-all"
                      : "text-gray-700 text-sm font-medium px-3 py-1 hover:underline hover:bg-gray-100 rounded transition-all"
                  }
                >
                  Inloggen
                </button>
              </Link>
              <Link href="/aanmelden">
                <button
                  className={
                    transparent && !scrolled
                      ? "bg-white text-gray-900 font-bold rounded-full px-5 py-2 shadow-sm hover:bg-gray-100 transition-colors"
                      : "bg-[#5E3C44] text-white font-bold rounded-full px-5 py-2 shadow-sm hover:bg-[#4A2D35] transition-colors"
                  }
                >
                  Start nu
                </button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
