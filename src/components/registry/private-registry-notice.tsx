'use client';

// Full‑screen notice for private registries (guest view)
// Background image is intentionally grayscale to keep it subtle and on‑brand.

// Accept generic props to avoid TSX prop errors from stray usages (e.g., slug)
export function PrivateRegistryNotice(_props: Record<string, unknown>) {
  return (
    <div className="relative min-h-screen w-full">
      {/* Logo top-left */}
      <div className="absolute left-0 top-0 z-20 p-6">
        <Link href="/" aria-label="Trouly home" className="inline-flex items-center gap-2">
          { }
          <img
            src="/Logo/TROULY-logo-white.png"
            alt="Trouly"
            className="h-8 w-auto md:h-10 select-none"
            draggable={false}
          />
        </Link>
      </div>
      {/* Background image (local asset). Add the file to public/images/. */}
      <div
        className="absolute inset-0 bg-center bg-cover"
        style={{
          backgroundImage: "url('/images/Lijst%20op%20Prive%20foto.jpg')",
          filter: 'grayscale(100%)',
        }}
      />
      {/* Dark overlay for contrast */}
      <div className="absolute inset-0 bg-black/45" />

      {/* Centered message */}
      <div className="relative z-10 flex min-h-screen items-center justify-center px-6">
        <div className="max-w-2xl text-left">
          <h1 className="text-4xl md:text-6xl font-semibold text-white">
            Deze Trouly-pagina is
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
import Link from 'next/link';
