"use client";

import * as Dialog from '@radix-ui/react-dialog';
import Image from 'next/image';
import { X, Maximize2 } from 'lucide-react';
import { useState } from 'react';

type ZoomableImageProps = {
  src: string;
  alt?: string;
  aspect?: string; // e.g., '16/10'
};

export function ZoomableImage({ src, alt = '', aspect = '16/10' }: ZoomableImageProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-gray-200 overflow-hidden bg-white">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative w-full group"
        style={{ aspectRatio: aspect }}
        aria-label="Vergroot afbeelding"
      >
        <Image
          src={src}
          alt={alt}
          fill
          sizes="(min-width: 768px) 768px, 100vw"
          quality={85}
          priority={false}
          style={{ objectFit: 'contain', imageRendering: 'auto' }}
          draggable={false}
          decoding="async"
        />
        <span className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/85 px-2 py-1 text-[11px] text-gray-700 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity">
          <Maximize2 className="h-3.5 w-3.5" />
          Vergroten
        </span>
      </button>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay asChild>
            <div className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-sm" />
          </Dialog.Overlay>
          <Dialog.Content asChild>
            <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
              <div className="relative w-full max-w-5xl">
                <Dialog.Title className="sr-only">Vergrote afbeelding</Dialog.Title>
                <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="absolute -top-2 -right-2 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-gray-700 shadow hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-white/80 pointer-events-auto"
                    aria-label="Sluiten"
                  >
                    <X className="h-4 w-4" />
                  </button>
                <div className="relative w-full" style={{ height: '80vh' }}>
                  <Image
                    src={src}
                    alt={alt}
                    fill
                    sizes="(min-width: 1024px) 1024px, 100vw"
                    quality={85}
                    style={{ objectFit: 'contain' }}
                    draggable={false}
                    decoding="async"
                  />
                </div>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
