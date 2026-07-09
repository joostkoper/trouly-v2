'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Heart, Gift } from 'lucide-react';
import Link from 'next/link';
import { trackEvent } from '@/lib/analytics';
import Image from 'next/image';

interface HeroSectionProps {
  partnerOne?: string;
  partnerTwo?: string;
  weddingDate?: string;
  greeting?: string;
  heroImage?: string;
}

export function HeroSection({
  partnerOne = "Jouw naam",
  partnerTwo = "Partner naam",
  weddingDate = "Jullie trouwdatum",
  greeting = "Welkom bij onze Trouly",
  heroImage = "https://images.unsplash.com/photo-1519741497674-611481863552?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=2070&q=80"
}: HeroSectionProps) {
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const handleScroll = () => setScrollY(window.scrollY);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Calculate opacity and transform based on scroll for elegant fade/parallax effect
  const textOpacity = Math.max(0.2, 1 - scrollY / 400);
  const textTransform = `translateY(${scrollY * 0.5}px)`;

  return (
    <section className="relative h-[60vh] sm:h-[70vh] lg:h-[80vh] w-full overflow-hidden">
      {/* Hero Image */}
      <div className="absolute inset-0">
        <Image
          src={heroImage}
          alt="Wedding hero"
          fill
          className="object-cover object-center"
          priority
        />
        {/* Dark gradient overlay for text contrast and depth */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/40 to-black/60" />
      </div>

      {/* Hero Content */}
      <div className="relative z-10 h-full flex items-center">
        <div
          className="px-6 sm:px-12 lg:px-16 xl:px-20 max-w-4xl"
          style={{
            opacity: textOpacity,
            transform: textTransform,
            transition: 'opacity 0.1s ease-out'
          }}
        >
          {/* Partner Names */}
          <h1 className="text-4xl sm:text-5xl lg:text-7xl font-bold text-white mb-4 leading-tight">
            {partnerOne} <span className="text-red-200">&</span> {partnerTwo}
          </h1>

          {/* Wedding Date */}
          <p className="text-xl sm:text-2xl lg:text-3xl text-white font-light mb-6 opacity-90">
            {weddingDate}
          </p>

          {/* Optional Greeting */}
          {greeting && (
            <p className="text-lg sm:text-xl text-white mb-8 opacity-80 max-w-2xl leading-relaxed">
              {greeting}
            </p>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4">
            <Link href="/aanmelden" onClick={() => trackEvent('signup_start', { location: 'hero' })}>
              <Button size="lg" className="bg-[#5E3C44] hover:bg-[#4A2D35] text-white shadow-lg">
                <Heart className="h-5 w-5 mr-2" />
                Maak je lijst
              </Button>
            </Link>
            <Link href="/browse">
              <Button
                variant="outline"
                size="lg"
                className="bg-white/10 border-white/30 text-white hover:bg-white/20 backdrop-blur-sm"
              >
                <Gift className="h-5 w-5 mr-2" />
                Bekijk lijsten
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Scroll indicator */}
      <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 animate-bounce">
        <div className="w-6 h-10 border-2 border-white/50 rounded-full flex justify-center">
          <div className="w-1 h-3 bg-white/70 rounded-full mt-2 animate-pulse" />
        </div>
      </div>
    </section>
  );
}
