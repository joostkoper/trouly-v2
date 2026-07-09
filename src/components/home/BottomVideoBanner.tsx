'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';

// Footer poster (Firebase)
const FOOTER_POSTER_URL =
  "https://firebasestorage.googleapis.com/v0/b/trouly-3c490.firebasestorage.app/o/footer-poster.jpg?alt=media&token=73c5020f-8ece-416b-81d9-5124331f9467";

export default function BottomVideoBanner() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const tryPlay = async () => {
      try {
        await video.play();
      } catch {
        const onInteract = async () => {
          try {
            await video.play();
            document.removeEventListener('touchstart', onInteract);
            document.removeEventListener('click', onInteract);
          } catch {}
        };
        document.addEventListener('touchstart', onInteract);
        document.addEventListener('click', onInteract);
      }
    };

    video.setAttribute('playsinline', 'true');
    video.setAttribute('webkit-playsinline', 'true');
    video.loop = true;
    video.muted = true;
    tryPlay();
  }, []);

  return (
    <section className="relative w-full overflow-hidden min-h-[60vh] md:min-h-[70vh]">
      {/* Background looping video */}
      <video
        ref={videoRef}
        poster={FOOTER_POSTER_URL}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover"
      >
        <source
          src="https://firebasestorage.googleapis.com/v0/b/trouly-3c490.firebasestorage.app/o/Homepage%20footer%20video.webm?alt=media&token=3f81faac-ff54-4182-9ac7-b46476a25496"
          type="video/webm"
        />
        <source
          src="https://firebasestorage.googleapis.com/v0/b/trouly-3c490.firebasestorage.app/o/Homepage%20footer%20video.mp4?alt=media&token=2e38a474-fc63-4be7-8df6-240e3702983e"
          type="video/mp4"
        />
      </video>

      {/* Overlay */}
      <div className="absolute inset-0 bg-black/40" />

      {/* Content */}
      <div className="relative z-10 mx-auto flex min-h-[60vh] w-full max-w-6xl items-center justify-center px-4 pt-28 pb-20 md:min-h-[70vh] md:pt-36">
        <div className="text-center">
          <motion.h2
            initial={{ opacity: 0, y: 8 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.6, ease: 'easeOut', delay: 0.1 }}
            className="text-4xl font-extrabold text-white md:text-6xl"
          >
            Maak jullie liefdesverhaal onvergetelijk.
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.6, ease: 'easeOut', delay: 0.2 }}
            className="mx-auto mt-4 max-w-xl text-lg md:text-xl text-white/85"
          >
            Begin vandaag nog met Trouly.
          </motion.p>
          <div className="mt-8">
            <Link href="/aanmelden">
              <motion.button
                initial={{ opacity: 0, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.6 }}
                transition={{ duration: 0.6, ease: 'easeOut', delay: 0.3 }}
                className="rounded-full bg-white px-8 py-4 md:px-10 md:py-5 font-bold text-[#5E3C44] shadow-lg transition-colors hover:bg-gray-100"
              >
                Start Gratis
              </motion.button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
