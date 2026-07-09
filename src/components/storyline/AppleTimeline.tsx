"use client";

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { motion, useScroll, useTransform } from 'framer-motion';

export type AppleTimelineItem = {
  id: string;
  title: string;
  description: string;
  image_url?: string;
  video_url?: string;
  price?: number | null;
};

type Props = {
  items: AppleTimelineItem[];
  onContribute?: (item: AppleTimelineItem) => void;
};

export function AppleTimeline({ items, onContribute }: Props) {
  const sectionRefs = useRef<HTMLDivElement[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [preview, setPreview] = useState<AppleTimelineItem | null>(null);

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
      { root: null, threshold: [0.25, 0.6, 0.9], rootMargin: '-10% 0px -10% 0px' }
    );
    els.forEach((el) => el && obs.observe(el));
    return () => obs.disconnect();
  }, [items.length]);

  function Panel({ item, index }: { item: AppleTimelineItem; index: number }) {
    const ref = useRef<HTMLDivElement | null>(null);
    const isRight = index % 2 === 1;
    const { scrollYProgress } = useScroll({ target: ref, offset: ['start 80%', 'end 20%'] });
    const y = useTransform(scrollYProgress, [0, 1], [24, -24]);
    const scale = useTransform(scrollYProgress, [0, 1], [0.98, 1]);
    const opacity = useTransform(scrollYProgress, [0, 1], [0.6, 1]);

    const media = (
      <div className="relative h-[58vh] min-h-[340px]">
        {item.video_url ? (
          <video src={item.video_url} className="h-full w-full object-cover" autoPlay muted loop playsInline />
        ) : (
          <Image src={item.image_url || ''} alt={item.title} fill className="object-cover" sizes="100vw" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/5 to-transparent" />
        <motion.div style={{ y, opacity }} className="absolute bottom-6 left-6 right-6">
          <h3 className="text-3xl md:text-4xl font-semibold text-white tracking-tight drop-shadow-sm">{item.title}</h3>
        </motion.div>
      </div>
    );

    return (
      <motion.div
        ref={(el) => {
          ref.current = el;
          if (el) sectionRefs.current[index] = el;
        }}
        data-index={index}
        className={`relative md:w-1/2 ${isRight ? 'md:ml-auto md:pr-20' : 'md:mr-auto md:pl-20'} pl-12 md:pl-0`}
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-10% 0px -10% 0px' }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Dot */}
        <div className={`absolute top-4 left-3 md:left-1/2 md:-translate-x-1/2 h-3 w-3 rounded-full ${activeIdx === index ? 'bg-black' : 'bg-gray-300'} shadow-[0_0_0_4px_rgba(0,0,0,0.07)]`} />
        {/* Card */}
        <motion.div style={{ scale }} className="rounded-3xl overflow-hidden bg-white border border-gray-100 shadow-[0_18px_50px_rgba(0,0,0,0.08)]">
          <motion.div whileHover={{ scale: 1.01 }} className="origin-center">
            {media}
          </motion.div>
          <div className="p-6 md:p-7">
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-10% 0px -10% 0px' }}
              transition={{ duration: 0.45 }}
              className="text-gray-700 leading-relaxed text-[15px] md:text-base"
            >
              {item.description}
            </motion.p>
            <div className="mt-4 flex items-center justify-between">
              {typeof item.price === 'number' ? (
                <div className="text-sm font-semibold text-gray-900">Contribution: €{item.price.toFixed(0)}</div>
              ) : <div />}
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setPreview(item)}
                className="rounded-full bg-black text-white px-4 py-2 text-sm hover:bg-gray-900"
              >
                View
              </motion.button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <div className="relative">
      {/* Center line (sticky on desktop) */}
      <div className="absolute left-4 top-0 bottom-0 w-[2px] bg-gradient-to-b from-gray-200 via-gray-300 to-gray-200 md:hidden" />
      <div className="hidden md:block sticky top-24 h-[60vh] mx-auto w-[2px] bg-gradient-to-b from-gray-200 via-gray-300 to-gray-200" />

      {/* Progress dots (right) */}
      <div className="hidden md:block fixed right-8 top-1/2 -translate-y-1/2 z-10">
        <div className="flex flex-col items-center gap-2">
          {items.map((it, i) => (
            <div key={it.id} className={`h-2 w-2 rounded-full transition-colors ${activeIdx === i ? 'bg-black' : 'bg-gray-300'}`} />
          ))}
        </div>
      </div>

      <div className="space-y-14 md:space-y-20">
        {items.map((item, i) => (
          <Panel key={item.id} item={item} index={i} />
        ))}
      </div>

      {/* Modal */}
      {preview && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/50" onClick={() => setPreview(null)} />
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="w-full max-w-4xl rounded-3xl overflow-hidden bg-white shadow-2xl border border-gray-200">
              <div className="relative h-[50vh] min-h-[320px]">
                {preview.video_url ? (
                  <video src={preview.video_url} className="h-full w-full object-cover" autoPlay muted loop playsInline />
                ) : (
                  <Image src={preview.image_url || ''} alt={preview.title} fill className="object-cover" sizes="100vw" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/10 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4">
                  <h3 className="text-2xl md:text-3xl font-semibold text-white drop-shadow">{preview.title}</h3>
                </div>
              </div>
              <div className="p-6 md:p-7">
                <p className="text-gray-700 leading-relaxed">{preview.description}</p>
                <div className="mt-4 flex items-center justify-between">
                  {typeof preview.price === 'number' ? (
                    <div className="text-sm font-semibold text-gray-900">Contribution: €{preview.price.toFixed(0)}</div>
                  ) : <div />}
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => { onContribute?.(preview); setPreview(null); }}
                    className="rounded-full bg-black text-white px-4 py-2 text-sm hover:bg-gray-900"
                  >
                    Contribute
                  </motion.button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
