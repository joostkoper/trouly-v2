'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Heart, LogOut, User as UserIcon } from 'lucide-react';
import { HeroScrollText } from './HeroScrollText';
import type { User } from '@supabase/supabase-js';

interface HeroSectionProps {
  headline?: string;
  subheadline?: string;
}

export function HeroSection({
  headline = "Trouly",
  subheadline = "De mooiste trouwcadeaulijst van Nederland"
}: HeroSectionProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = useMemo(() => createSupabaseClient(), []);
  const router = useRouter();

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;


    const playVideo = async () => {
      try {
        await video.play();
      } catch (error) {
        const handleUserInteraction = async () => {
          try {
            await video.play();
            document.removeEventListener('touchstart', handleUserInteraction);
            document.removeEventListener('click', handleUserInteraction);
          } catch (err) {
            // ignore
          }
        };
        document.addEventListener('touchstart', handleUserInteraction);
        document.addEventListener('click', handleUserInteraction);
      }
    };

    video.setAttribute('playsinline', 'true');
    video.setAttribute('webkit-playsinline', 'true');

    // Set playback speed to 0.8x (80% of normal speed) for smoother playback
    video.playbackRate = 0.8;

    // Enable hardware acceleration and smooth rendering
    video.style.willChange = 'transform';
    video.style.transform = 'translateZ(0)';

    video.addEventListener('loadeddata', () => {
      // Ensure playback rate is set after loading
      video.playbackRate = 0.8;
    });

    playVideo();
  }, []);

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
    <section className="relative h-screen overflow-hidden" aria-label={`${headline} — ${subheadline}`}>
      {/* Background Video */}
      <video
        ref={videoRef}
        poster="https://firebasestorage.googleapis.com/v0/b/trouly-3c490.firebasestorage.app/o/hero-poster.jpg?alt=media&token=4d011d2f-254e-4f1a-8144-42e528835726"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        className="absolute top-0 left-0 w-full h-[100svh] object-cover z-0"
        style={{
          filter: 'blur(0px)',
          transform: 'scale(1.02)',
          backfaceVisibility: 'hidden',
          perspective: '1000px'
        }}
      >
        <source
          src="https://firebasestorage.googleapis.com/v0/b/trouly-3c490.firebasestorage.app/o/Trouly-hero-video.webm?alt=media&token=74e778fc-1cae-44cf-bc74-02aab3ca6155"
          type="video/webm"
        />
        <source
          src="https://firebasestorage.googleapis.com/v0/b/trouly-3c490.firebasestorage.app/o/Trouly-hero-video.mp4?alt=media&token=542e1b2f-d901-43f1-a310-25c0d9199b05"
          type="video/mp4"
        />
      </video>

      {/* Dark Overlay */}
      <div className="absolute inset-0 bg-black/40 z-10"></div>

      {/* Navigation Overlay */}
      <header className="absolute top-0 left-0 right-0 z-50">
        <div className="container mx-auto px-4 py-6 flex items-center justify-between">
          <Link href="/" className="flex items-center space-x-2">
            <Heart className="h-6 w-6 text-red-300 transition-colors duration-300" />
            <span className="text-xl font-bold text-white transition-colors duration-300">
              Trouly
            </span>
          </Link>

          <nav className="hidden md:flex items-center space-x-6">
            <Link
              href="/browse"
              className="text-white/80 hover:text-white transition-colors duration-300"
            >
              Lijsten Bekijken
            </Link>
            <Link
              href="/how-it-works"
              className="text-white/80 hover:text-white transition-colors duration-300"
            >
              Hoe werkt het?
            </Link>
          </nav>

          <div className="flex items-center space-x-4">
            {loading ? (
              <div className="w-8 h-8 bg-white/20 rounded animate-pulse" />
            ) : user ? (
              <div className="flex items-center space-x-2">
                <Link href="/dashboard">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-white hover:bg-white/10"
                  >
                    <UserIcon className="h-4 w-4 mr-2" />
                    Dashboard
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSignOut}
                  className="text-white hover:bg-white/10"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center space-x-3">
                <Link href="/inloggen">
                  <Button
                    variant="ghost"
                    className="bg-white/10 border border-white/30 text-white hover:bg-white/20 backdrop-blur-sm"
                  >
                    Inloggen
                  </Button>
                </Link>
                <Link href="/aanmelden">
                  <Button className="bg-[#5E3C44] hover:bg-[#4A2D35] text-white">
                    Start Gratis
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Scrollable Text Content */}
      <HeroScrollText />

      {/* Scroll Indicator */}
      <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 animate-bounce z-20">
        <div className="w-6 h-10 border-2 border-white/50 rounded-full flex justify-center">
          <div className="w-1 h-3 bg-white/70 rounded-full mt-2 animate-pulse" />
        </div>
      </div>
    </section>
  );
}
