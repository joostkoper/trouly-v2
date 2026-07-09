'use client';

import Link from 'next/link';

export default function StylePreviewSection() {
  return (
    <section className="w-full bg-[#5E3C44] py-20 md:py-24">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-bold text-white md:text-4xl">
            Ontdek hoe stijlvol jullie Trouly kan zijn
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-white/85 md:text-xl">
            Van omslagfoto tot typografie: alles past bij jullie verhaal. Probeer direct zelf.
          </p>

          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link href="/aanmelden">
              <button className="w-full rounded-full bg-white px-6 py-3 font-semibold text-[#5E3C44] shadow-sm transition-colors hover:bg-gray-100 sm:w-auto sm:px-7 sm:py-3.5">
                Start Gratis
              </button>
            </Link>
          </div>
        </div>

      </div>
    </section>
  );
}
