'use client';

import Link from 'next/link';

export function PrivateWebsiteNotice() {
  return (
    <div className="relative min-h-screen w-full">
      <div className="absolute left-0 top-0 z-20 p-6">
        <Link href="/" aria-label="Trouly home" className="inline-flex items-center gap-2">
          <img
            src="/Logo/TROULY-logo-white.png"
            alt="Trouly"
            className="h-8 w-auto md:h-10 select-none"
            draggable={false}
          />
        </Link>
      </div>
      <div
        className="absolute inset-0 bg-center bg-cover"
        style={{
          backgroundImage: "url('/images/Lijst%20op%20Prive%20foto.jpg')",
          filter: 'grayscale(100%)',
        }}
      />
      <div className="absolute inset-0 bg-black/45" />

      <div className="relative z-10 flex min-h-screen items-center justify-center px-6">
        <div className="max-w-2xl text-left">
          <h1 className="text-4xl md:text-6xl font-semibold text-white">
            Deze Trouly-website is
            <br />
            nog in de maak.
          </h1>
          <p className="mt-3 text-base md:text-lg text-gray-100">
            (Nog even geduld — iets moois komt eraan.)
          </p>
        </div>
      </div>
    </div>
  );
}
