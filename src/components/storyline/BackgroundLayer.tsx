"use client";

import { motion } from 'framer-motion';
import React from 'react';

interface Props {
  gradients: string[];
  activeIndex: number;
}

// A full-viewport background layer that crossfades Tailwind gradients
export function BackgroundLayer({ gradients, activeIndex }: Props) {
  return (
    <div className="pointer-events-none fixed inset-0 z-0">
      {gradients.map((g, i) => (
        <motion.div
          key={`${i}-${g}`}
          className={`absolute inset-0 bg-gradient-to-b ${g}`}
          initial={false}
          animate={{ opacity: activeIndex === i ? 1 : 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </div>
  );
}

