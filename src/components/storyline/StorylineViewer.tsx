"use client";

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { motion, useScroll, useTransform } from 'framer-motion';
import type { StoryStop, StoryViewMode } from './types';

interface Props {
  stops: StoryStop[];
  mode: StoryViewMode;
  onContribute?: (stop: StoryStop) => void;
}

function ListView({ stops, onContribute }: { stops: StoryStop[]; onContribute?: (stop: StoryStop) => void }) {
  const sorted = [...stops].sort((a, b) => a.order - b.order);
  return (
    <div className="space-y-4">
      {sorted.map((s) => (
        <div key={s.id} className="rounded-xl border border-gray-200 bg-white shadow-sm p-4 flex gap-4">
          <div className="relative h-24 w-32 overflow-hidden rounded-lg">
            <Image src={s.image_url} alt={s.title} fill className="object-cover" sizes="128px" />
          </div>
          <div className="flex-1">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-semibold text-gray-900">{s.title}</h3>
              {typeof s.price === 'number' && (
                <div className="text-sm font-semibold text-gray-900">€{s.price.toFixed(0)}</div>
              )}
            </div>
            <p className="mt-1 text-sm text-gray-600">{s.description}</p>
            <div className="mt-3">
              <button
                onClick={() => onContribute?.(s)}
                className="rounded-full bg-[#5E3C44] hover:bg-[#4A2D35] text-white px-4 py-2 text-sm"
              >
                Draag bij
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function TimelineView({ stops, onContribute }: { stops: StoryStop[]; onContribute?: (stop: StoryStop) => void }) {
  const sorted = [...stops].sort((a, b) => a.order - b.order);

  // Story mode: immersive scrollytelling timeline with progress indicators

  // Track which panel is active (in viewport) to highlight the timeline dot
  const sectionRefs = useRef<HTMLDivElement[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: containerProgress } = useScroll({
    target: containerRef,
    offset: ['start 10%', 'end 90%'],
  });
  const drawnHeight = useTransform(containerProgress, [0, 1], ['0%', '100%']);
  const overlayOpacity = useTransform(containerProgress, [0, 0.02, 0.98, 1], [0, 1, 1, 0]);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const els = sectionRefs.current;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) {
          const idx = Number((visible[0].target as HTMLElement).dataset['index']);
          if (!Number.isNaN(idx)) setActiveIdx(idx);
        }
      },
      { root: null, threshold: [0.2, 0.5, 0.8], rootMargin: '-10% 0px -10% 0px' }
    );
    els.forEach((el) => el && obs.observe(el));
    return () => obs.disconnect();
  }, [sorted.length]);

  const StopPanel: React.FC<{ stop: Props['stops'][number]; index: number }> = ({ stop, index }) => {
    const ref = useRef<HTMLDivElement | null>(null);
    const { scrollYProgress } = useScroll({
      target: ref,
      offset: ['start 80%', 'end 20%'],
    });
    const y = useTransform(scrollYProgress, [0, 1], [20, -20]);
    const scale = useTransform(scrollYProgress, [0, 1], [0.98, 1]);
    const opacity = useTransform(scrollYProgress, [0, 1], [0.6, 1]);

    const media = (
      <div className="relative h-[60vh] min-h-[360px] md:h-[70vh]">
        {stop.video_url ? (
          <video
            src={stop.video_url}
            className="h-full w-full object-cover"
            autoPlay
            muted
            loop
            playsInline
          />
        ) : (
          <Image src={stop.image_url} alt={stop.title} fill className="object-cover" sizes="100vw" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/10 to-transparent" />
        <motion.div style={{ y, opacity }} className="absolute bottom-6 left-6 right-6">
          <h3 className="text-2xl md:text-3xl font-semibold text-white drop-shadow">
            {stop.title}
          </h3>
        </motion.div>
      </div>
    );

    const isRight = index % 2 === 1;
    return (
      <motion.div
        ref={(el) => {
          ref.current = el;
          if (el) sectionRefs.current[index] = el;
        }}
        data-index={index}
        className={`relative pl-12 md:pl-0 md:w-1/2 ${isRight ? 'md:ml-auto md:pr-16' : 'md:mr-auto md:pl-16'}`}
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-10% 0px -10% 0px' }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Dot (left on mobile, centered on desktop) with glow when active */}
        <motion.div
          className="absolute top-4 left-3 md:left-1/2 md:-translate-x-1/2 h-3 w-3 rounded-full z-30"
          animate={activeIdx === index ? { scale: [1, 1.12, 1], boxShadow: ['0 0 0 4px rgba(94,60,68,0.12)', '0 0 0 8px rgba(94,60,68,0.18)', '0 0 0 4px rgba(94,60,68,0.12)'] } : { scale: 1, boxShadow: '0 0 0 4px rgba(0,0,0,0.08)' }}
          transition={{ duration: 1.6, ease: 'easeInOut', repeat: activeIdx === index ? Infinity : 0 }}
          style={{ backgroundColor: activeIdx === index ? '#5E3C44' : '#9CA3AF' }}
        />
        {/* Card */}
        <motion.div style={{ scale }} className="rounded-2xl overflow-hidden bg-white border border-gray-100 shadow-[0_20px_60px_rgba(0,0,0,0.08)]">
          {media}
          <div className="p-5 md:p-6">
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-10% 0px -10% 0px' }}
              transition={{ duration: 0.45 }}
              className="text-gray-700 leading-relaxed"
            >
              {stop.description}
            </motion.p>
            <div className="mt-4 flex items-center justify-between">
              {typeof stop.price === 'number' ? (
                <div className="text-sm font-semibold text-gray-900">Bijdrage: €{stop.price.toFixed(0)}</div>
              ) : <div />}
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onContribute?.(stop)}
                className="rounded-full bg-[#5E3C44] hover:bg-[#4A2D35] text-white px-4 py-2 text-sm"
              >
                Draag bij
              </motion.button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    );
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Sticky center line + drawn progress overlay */}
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
      {/* Progress indicators on right */}
      <div className="hidden md:block fixed right-6 top-1/2 -translate-y-1/2 z-10">
        <div className="flex flex-col items-center gap-2">
          {sorted.map((s, i) => (
            <div key={s.id} className={`h-2 w-2 rounded-full transition-colors ${activeIdx === i ? 'bg-[#5E3C44]' : 'bg-gray-300'}`} />
          ))}
        </div>
      </div>
      <div className="space-y-12">
        {sorted.map((s, i) => (
          <StopPanel key={s.id} stop={s} index={i} />
        ))}
      </div>
    </div>
  );
  return (
    <div ref={containerRef} className="relative">
      {/* Sticky center line + drawn progress overlay */}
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
      {/* Progress indicators on right */}
      <div className="hidden md:block fixed right-6 top-1/2 -translate-y-1/2 z-10">
        <div className="flex flex-col items-center gap-2">
          {sorted.map((s, i) => (
            <div key={s.id} className={`h-2 w-2 rounded-full transition-colors ${activeIdx === i ? 'bg-[#5E3C44]' : 'bg-gray-300'}`} />
          ))}
        </div>
      </div>
      <div className="space-y-12">
        {sorted.map((s, i) => (
          <StopPanel key={s.id} stop={s} index={i} />
        ))}
      </div>
    </div>
  );
}

export function StorylineViewer({ stops, mode, onContribute }: Props) {
  return mode === 'list' ? (
    <ListView stops={stops} onContribute={onContribute} />
  ) : (
    <TimelineView stops={stops} onContribute={onContribute} />
  );
}
