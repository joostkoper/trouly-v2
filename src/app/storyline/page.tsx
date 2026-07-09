"use client";

import React, { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { Navbar } from '@/components/layout/navbar';
import { BackgroundLayer } from '@/components/storyline/BackgroundLayer';
import { SharedCoverSection } from '@/components/couples/shared-cover-section';
import { createSupabaseClient } from '@/lib/supabase';
import type { Couple } from '@/types';

// Two-stop themed dataset used for backgrounds and content
type Stop = {
  id: string;
  side: 'left' | 'right';
  title: string;
  description: string;
  gradient: string;
  mediaType?: 'image' | 'video';
  image?: string;
  video?: string;
};

const STOPS: Stop[] = [
  {
    id: 'recife-flight',
    side: 'left',
    title: 'Flight to Recife',
    description: 'Our journey begins — flying across the ocean to start our Brazilian honeymoon.',
    mediaType: 'image',
    image: 'https://images.pexels.com/photos/912050/pexels-photo-912050.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1200&h=800',
    gradient: 'from-blue-200 via-white to-blue-100',
  },
  {
    id: 'villa-pool',
    side: 'right',
    title: 'Luxury Villa with Pool',
    description: 'Two nights in a private villa with breathtaking views and our own pool.',
    mediaType: 'video',
    video: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
    gradient: 'from-rose-100 via-white to-orange-100',
  },
  {
    id: 'olinda-tour',
    side: 'left',
    title: 'Olinda Old Town',
    description: 'Colorful colonial streets, hand in hand, ending with a candlelit dinner.',
    mediaType: 'image',
    image: 'https://images.pexels.com/photos/338504/pexels-photo-338504.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1200&h=800',
    gradient: 'from-emerald-100 via-white to-teal-100',
  },
  {
    id: 'sunset-sail',
    side: 'right',
    title: 'Sunset Sail',
    description: 'Golden hour on the water, toasting to our future.',
    mediaType: 'image',
    image: 'https://images.pexels.com/photos/1049298/pexels-photo-1049298.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1200&h=800',
    gradient: 'from-orange-100 via-white to-rose-100',
  },
];

export default function TroulyStorylineStartPage() {
  const pageRef = useRef<HTMLDivElement | null>(null);
  const heroRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const blockRefs = useRef<HTMLDivElement[]>([]);
  const [activeBlock, setActiveBlock] = useState<number>(-1);
  const romeRef = useRef<HTMLDivElement | null>(null);
  const [romeBurst, setRomeBurst] = useState(0);

  // Page-wide scroll progress
  const { scrollYProgress } = useScroll({ target: pageRef, offset: ['start start', 'end end'] });
  const { scrollYProgress: timelineProgress } = useScroll({
    target: timelineRef,
    offset: ['start 10%', 'end 90%'],
  });

  // Cross-fade hero out, timeline in
  // Make the first block appear sooner by tightening thresholds
  const heroOpacity = useTransform(scrollYProgress, [0, 0.08, 0.16], [1, 0.8, 0]);
  const heroScale = useTransform(scrollYProgress, [0, 0.16], [1, 0.985]);
  const timelineOpacity = useTransform(scrollYProgress, [0.04, 0.12, 0.2], [0, 0.5, 1]);
  const drawnHeight = useTransform(timelineProgress, [0, 1], ['0%', '100%']);
  const overlayOpacity = useTransform(timelineProgress, [0, 0.02, 0.98, 1], [0, 1, 1, 0]);

  // Per-block parallax for the hero Rome block
  const { scrollYProgress: romeProgress } = useScroll({ target: romeRef, offset: ['start 80%', 'end 20%'] });
  const romeImgY = useTransform(romeProgress, [0, 1], ['-6%', '6%']);
  const romeTextY = useTransform(romeProgress, [0, 1], ['6%', '-6%']);

  // Load current couple/registry (owner/editor) to render cover + greeting like /mijn-cadeaulijst
  const [couple, setCouple] = useState<Couple | null>(null);
  useEffect(() => {
    const run = async () => {
      try {
        const supabase = createSupabaseClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data } = await supabase
          .from('registries')
          .select('*, registry_members!inner(user_id, role)')
          .eq('registry_members.user_id', user.id)
          .in('registry_members.role', ['owner','editor'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (data) setCouple(data as Couple);
      } catch {}
    };
    run();
  }, []);

  // Observe storyline blocks to light up the active dot
  useEffect(() => {
    const els = blockRefs.current.filter(Boolean);
    if (!els.length) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) {
          const idx = Number((visible[0].target as HTMLElement).dataset['index']);
          if (!Number.isNaN(idx)) setActiveBlock(idx);
        }
      },
      { root: null, threshold: [0.2, 0.5, 0.8], rootMargin: '-10% 0px -10% 0px' }
    );
    els.forEach((el) => el && obs.observe(el));
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={pageRef} className="min-h-[200vh] bg-gradient-to-b from-gray-100 via-white to-white">
      {/* Fixed header matching cadeaulijst */}
      <div className="fixed inset-x-0 top-0 z-50">
        <Navbar />
      </div>
      {/* Add top offset so content isn't hidden behind header on small screens */}
      <div className="h-16" aria-hidden />
      {/* Hero Intro (fullscreen) */}
      <motion.section
        ref={heroRef}
        style={{ opacity: heroOpacity, scale: heroScale }}
        className="relative z-10 min-h-[72vh] md:min-h-[70vh] overflow-hidden"
      >
        {/* Cover section from registry, fallback to elegant hero if not available */}
        {couple ? (
          <SharedCoverSection couple={couple} />
        ) : (
          <div className="absolute inset-0">
            <img
              src="https://images.unsplash.com/photo-1519741497674-611481863552?w=1920&h=1080&fit=crop"
              alt="Trouly hero background"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-black/40" />
            <div className="relative z-10 h-full flex items-center justify-center text-center px-6">
              <div>
                <motion.h1
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
                  className="text-white text-4xl md:text-6xl font-semibold tracking-tight"
                >
                  Our Wedding Journey Begins
                </motion.h1>
                <motion.p
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.25 }}
                  className="mt-4 text-white/85 text-base md:text-lg"
                >
                  Scroll to follow our honeymoon adventure
                </motion.p>
              </div>
            </div>
          </div>
        )}

        {/* Subtle scroll-down indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8, duration: 0.6 }}
          className="absolute left-1/2 -translate-x-1/2 bottom-10 z-10"
        >
          <div className="h-10 w-6 rounded-full border-2 border-white/70 flex items-start justify-center p-1">
            <motion.div
              animate={{ y: [0, 12, 0] }}
              transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
              className="h-2 w-1 rounded-full bg-white"
            />
          </div>
        </motion.div>
      </motion.section>

      {/* Sticky center line + drawn progress overlay for the whole storyline area */}
      <motion.div
        style={{ opacity: overlayOpacity }}
        className="pointer-events-none hidden md:block fixed left-1/2 top-24 z-20 -translate-x-1/2 h-[70vh]"
      >
        <div className="relative h-full w-[2px]">
          <div className="absolute inset-0 bg-gradient-to-b from-gray-200 via-gray-300 to-gray-200" />
          <motion.div style={{ height: drawnHeight }} className="absolute top-0 left-0 w-[2px] bg-[#5E3C44]" />
          <motion.div style={{ height: drawnHeight }} className="absolute top-0 left-0 w-[6px] -translate-x-[2px] bg-[#5E3C44]/20 blur-[2px]" />
        </div>
      </motion.div>
      <motion.div
        style={{ opacity: overlayOpacity }}
        className="pointer-events-none md:hidden fixed left-4 top-24 z-20 h-[70vh]"
      >
        <div className="relative h-full w-[2px]">
          <div className="absolute inset-0 bg-gradient-to-b from-gray-200 via-gray-300 to-gray-200" />
          <motion.div style={{ height: drawnHeight }} className="absolute top-0 left-0 w-[2px] bg-[#5E3C44]" />
          <motion.div style={{ height: drawnHeight }} className="absolute top-0 left-0 w-[6px] -translate-x-[2px] bg-[#5E3C44]/20 blur-[2px]" />
        </div>
      </motion.div>

      {/* Background layer behind timeline + stops */}
      <BackgroundLayer gradients={STOPS.map((s) => s.gradient)} activeIndex={activeBlock < 0 ? 0 : activeBlock} />

      {/* Storyline wrapper to measure progress and host blocks */}
      <div ref={timelineRef} className="relative z-10">
        {/* Timeline section intro (fades in as hero scrolls out) */}
        <motion.section style={{ opacity: timelineOpacity }} className="relative">

        {/* First timeline block (full width, aligned ~20% from left) */}
        <div className="w-full py-32">
          <motion.div
            ref={(el) => { if (el) { blockRefs.current[0] = el; romeRef.current = el; } }}
            data-index={0}
            className="relative"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-10% 0px -10% 0px' }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Dot with glow animation when in view */}
            <motion.div
              className="absolute top-4 left-3 md:left-1/2 md:-translate-x-1/2 h-3 w-3 rounded-full z-30"
              animate={activeBlock === 0 ? { scale: [1, 1.08, 1], boxShadow: ['0 0 0 4px rgba(94,60,68,0.12)', '0 0 0 9px rgba(94,60,68,0.18)', '0 0 0 4px rgba(94,60,68,0.12)'] } : { scale: 1, boxShadow: '0 0 0 4px rgba(0,0,0,0.08)' }}
              transition={{ duration: 2.0, ease: 'easeInOut', repeat: activeBlock === 0 ? Infinity : 0 }}
              style={{ backgroundColor: activeBlock === 0 ? '#5E3C44' : '#9CA3AF' }}
            />
            {/* Sparkle burst when clicking CTA */}
            <SparkleBurst trigger={romeBurst} />

            {/* Grid with center gap aligned to the spine */}
            <div className="grid w-full grid-cols-[1fr_64px_1fr] items-center py-32">
              {/* Large Image (left of spine) */}
              <div className="justify-self-end">
                <motion.div
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 1 }}
                  viewport={{ once: true, margin: '-12% 0px -12% 0px' }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.35 }}
                  className="rounded-xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.10)]"
                >
                  <motion.img
                    style={{ y: romeImgY }}
                    whileHover={{ scale: 1.02 }}
                    transition={{ duration: 0.35, ease: [0.22,1,0.36,1] }}
                    src={STOPS[0].image}
                    alt={STOPS[0].title}
                    className="w-[700px] h-[400px] object-cover"
                  />
                </motion.div>
              </div>
              {/* Center gap column (64px) */}
              <div />
              {/* Text (right of spine) */}
              <motion.div className="justify-self-start max-w-[400px]" style={{ y: romeTextY }}>
                <motion.h3
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-12% 0px -12% 0px' }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className="text-4xl font-bold text-gray-900 tracking-tight"
                >
                  {STOPS[0].title}
                </motion.h3>
                <motion.p
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-12% 0px -12% 0px' }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
                  className="mt-4 text-gray-700 leading-relaxed"
                >
                  {STOPS[0].description}
                </motion.p>
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-12% 0px -12% 0px' }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.25 }}
                  className="mt-6"
                >
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setRomeBurst((n) => n + 1)}
                    className="rounded-full bg-black hover:bg-gray-800 text-white px-6 py-3 text-sm"
                  >
                    Contribute to this gift
                  </motion.button>
                </motion.div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </motion.section>

      {/* Second stop only (using STOPS[1]) */}
      <section className="relative">

        <div className="hidden">
          {/*
            {
              title: 'The Wedding Send-Off',
              gift: 'Champagne send-off at the airport lounge.',
              story:
                'Our journey begins with a glass of champagne at the airport, dreaming about what awaits us in Brazil.',
              image: 'https://images.unsplash.com/photo-1519677100203-a0e668c92439?w=1920&h=1200&fit=crop',
            },
            
            
            {
              title: 'Cultural Touch: Olinda Old Town',
              gift: 'Guided tour of colorful Olinda + romantic dinner.',
              story:
                'Wandering the colonial streets, hand in hand, ending with a candlelit dinner.',
              image: 'https://images.unsplash.com/photo-1519682337058-a94d519337bc?w=1920&h=1200&fit=crop',
            },
            {
              title: 'Fernando de Noronha Adventure',
              gift: 'Flight + eco-tax contribution to enter the island.',
              story:
                'A paradise so beautiful it’s protected — every step here feels like stepping into another world.',
              image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1920&h=1200&fit=crop',
            },
            {
              title: 'Diving in Baía do Sancho',
              gift: 'Scuba diving session for two.',
              story:
                'Exploring crystal-clear waters, swimming with turtles and colorful fish.',
              image: 'https://images.unsplash.com/photo-1505761671935-60b3a7427bad?w=1920&h=1200&fit=crop',
            },
            {
              title: 'Sunset at Morro Dois Irmãos',
              gift: 'Sunset boat trip.',
              story:
                'The sky turns orange and pink as we toast to our future together.',
              image: 'https://images.unsplash.com/photo-1501975558162-1267e96a0866?w=1920&h=1200&fit=crop',
            },
            {
              title: 'Buggy Tour around Noronha',
              gift: 'Rental of a beach buggy for a day.',
              story:
                'Discovering hidden beaches and dramatic cliffs with the wind in our hair.',
              image: 'https://images.unsplash.com/photo-1570448503415-6aa4bd1670e3?w=1920&h=1200&fit=crop',
            },
            {
              title: 'Private Dinner on the Beach',
              gift: 'Beachfront romantic dinner.',
              story:
                'Barefoot in the sand, candles flickering, waves as the soundtrack.',
              image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=1920&h=1200&fit=crop',
            },
            {
              title: 'Return to Mainland: Fortaleza',
              gift: 'Short flight and beachfront hotel.',
              story:
                'Landing on the mainland again, ready to explore vibrant Ceará.',
              image: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=1920&h=1200&fit=crop',
            },
            {
              title: 'Jericoacoara Beach Adventure',
              gift: '3 nights in boutique hotel with pool.',
              story:
                'A dreamy fishing village where lagoons meet sand dunes — the perfect honeymoon hideaway.',
              image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=1920&h=1200&fit=crop',
            },
            {
              title: 'Lagoa do Paraíso Hammocks',
              gift: 'Day trip with hammocks in turquoise water.',
              story:
                'Swinging above crystal waters, cocktails in hand, nothing but happiness.',
              image: 'https://images.unsplash.com/photo-1493558103817-58b2924bce98?w=1920&h=1200&fit=crop',
            },
            {
              title: 'Dune Buggy Sunset in Jeri',
              gift: 'Sunset buggy ride across the dunes.',
              story:
                'The horizon endless, the sand glowing gold as the sun dips behind the ocean.',
              image: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=1920&h=1200&fit=crop',
            },
            {
              title: 'Amazon Connection – Manaus Stopover',
              gift: 'Jungle lodge 2 nights.',
              story:
                'Immersed in the sounds of the rainforest, waking up to monkeys and exotic birds.',
              image: 'https://images.unsplash.com/photo-1502082553048-f009c37129b9?w=1920&h=1200&fit=crop',
            },
            {
              title: 'Final Spa Retreat',
              gift: 'Luxury spa treatment for two before flying home.',
              story:
                'A last moment of pure relaxation, reflecting on a honeymoon we’ll never forget.',
              image: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=1920&h=1200&fit=crop',
            },
          */}
        </div>
      </section>

      {/* Remaining stops driven by STOPS (except the first already rendered) */}
      <section className="relative">
        <div className="w-full">
          {STOPS.slice(1).map((s, i) => (
            <BlockRow
              key={s.id}
              index={i}
              data={s}
              active={activeBlock === i + 1}
              registerRef={(el) => { if (el) blockRefs.current[i + 1] = el; }}
            />
          ))}
        </div>
      </section>

      {/* End storyline wrapper */}
      </div>

    </div>
  );
}

// Row component with parallax image and text using local scroll progress
function BlockRow({
  data,
  index,
  active,
  registerRef,
}: {
  data: Stop;
  index: number;
  active: boolean;
  registerRef: (el: HTMLDivElement | null) => void;
}) {
  const isRight = data.side === 'right';
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 80%', 'end 20%'] });
  const imgY = useTransform(scrollYProgress, [0, 1], ['-5%', '5%']);
  const textY = useTransform(scrollYProgress, [0, 1], ['5%', '-5%']);
  const [burst, setBurst] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Play/pause video when this stop becomes active
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (active) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [active]);

  return (
    <div
      ref={(el) => {
        ref.current = el;
        registerRef(el);
      }}
      data-index={index + 1}
      className="relative"
    >
      {/* Dot with glow when in view */}
      <motion.div
        className="absolute top-4 left-3 md:left-1/2 md:-translate-x-1/2 h-3 w-3 rounded-full z-30"
        animate={active ? { scale: [1, 1.08, 1], boxShadow: ['0 0 0 4px rgba(94,60,68,0.12)', '0 0 0 9px rgba(94,60,68,0.18)', '0 0 0 4px rgba(94,60,68,0.12)'] } : { scale: 1, boxShadow: '0 0 0 4px rgba(0,0,0,0.08)' }}
        transition={{ duration: 2.0, ease: 'easeInOut', repeat: active ? Infinity : 0 }}
        style={{ backgroundColor: active ? '#5E3C44' : '#9CA3AF' }}
      />
      {/* Sparkle burst when clicking CTA */}
      <SparkleBurst trigger={burst} />

      {/* Grid with center gap aligned to the spine */}
      <div className="grid w-full grid-cols-[1fr_64px_1fr] items-center py-32">
        {/* Left of spine */}
        <div className="justify-self-end">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-12% 0px -12% 0px' }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.10)]"
          >
            {data.mediaType === 'video' && data.video ? (
              <motion.div style={{ y: imgY }}>
                <video
                  ref={videoRef}
                  src={data.video}
                  className="w-[700px] h-[400px] object-cover"
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  autoPlay
                  poster="https://images.pexels.com/photos/258154/pexels-photo-258154.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1200&h=800"
                />
              </motion.div>
            ) : (
              <motion.img
                style={{ y: imgY }}
                whileHover={{ scale: 1.02 }}
                transition={{ duration: 0.35, ease: [0.22,1,0.36,1] }}
                src={data.image}
                alt={data.title}
                className="w-[700px] h-[400px] object-cover"
              />
            )}
          </motion.div>
        </div>
        {/* Center gap */}
        <div />
        {/* Right of spine */}
        <motion.div className="justify-self-start max-w-[400px]" style={{ y: textY }}>
          <motion.h3
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-12% 0px -12% 0px' }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="text-4xl font-bold text-gray-900 tracking-tight"
          >
            {data.title}
          </motion.h3>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-12% 0px -12% 0px' }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1], delay: 0.08 }}
            className="mt-4 text-gray-700 leading-relaxed"
          >
            {data.description}
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-12% 0px -12% 0px' }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
            className="mt-5"
          >
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setBurst((n) => n + 1)}
              className="rounded-full bg-black hover:bg-gray-800 text-white px-6 py-3 text-sm"
            >
              Contribute to this gift
            </motion.button>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}

// Simple sparkle/confetti burst using motion spans
function SparkleBurst({ trigger }: { trigger: number }) {
  // Avoid SSR hydration mismatch: render nothing until mounted and triggered
  const [mounted, setMounted] = useState(false);
  const [seeds, setSeeds] = useState<Array<{ x: number; y: number; size: number; rot: number; dur: number; color: string; delay: number; }> | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (trigger <= 0) return;
    const colors = ['#F3B6C6', '#EFD9E4', '#F7C6D6', '#EAC4CE', '#FFFFFF'];
    const arr = Array.from({ length: 14 }, () => ({
      x: (Math.random() * 200) - 100,
      y: -Math.random() * 40 - 20,
      size: Math.random() * 6 + 3,
      rot: Math.random() * 120 - 60,
      dur: 0.9 + Math.random() * 0.6,
      color: colors[Math.floor(Math.random() * colors.length)],
      delay: Math.random() * 0.05,
    }));
    setSeeds(arr);
    const t = setTimeout(() => setSeeds(null), 1400);
    return () => clearTimeout(t);
  }, [trigger, mounted]);

  if (!mounted || !seeds) return null;

  return (
    <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 -translate-y-4 z-20 w-[240px] h-[160px] overflow-visible">
      {seeds.map((s, i) => (
        <motion.span
          key={`${trigger}-${i}`}
          initial={{ opacity: 0, x: 0, y: 0, rotate: 0 }}
          animate={{ opacity: [0, 1, 0], x: s.x, y: s.y, rotate: s.rot }}
          transition={{ duration: s.dur, delay: s.delay, ease: [0.17, 0.55, 0.55, 1] }}
          style={{
            display: 'block',
            position: 'absolute',
            left: '50%',
            top: '0',
            width: s.size,
            height: s.size,
            background: s.color,
            borderRadius: 2,
            filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.15))',
          }}
        />
      ))}
    </div>
  );
}
