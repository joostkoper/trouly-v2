'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { Heart, ShieldCheck, Flower2, Lock, Landmark } from 'lucide-react';
import { DM_Serif_Display } from 'next/font/google';

const dmSerif = DM_Serif_Display({ subsets: ['latin'], weight: '400' });

function Principle({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-[#F9F7F7] p-4">
      <span className="text-[#5E3C44]">{icon}</span>
      <div>
        <p className="text-sm font-semibold text-[#333]">{title}</p>
        <p className="text-sm text-[#333] leading-relaxed">{text}</p>
      </div>
    </div>
  );
}

export default function OnsVerhaalClient() {
  return (
    <main className="text-[#333]">
      {/* Hero, same treatment as prijzen */}
      <section className="bg-gradient-to-b from-gray-100 to-white">
        <div className="mx-auto max-w-3xl px-6 md:px-0 pt-10 pb-6 md:pt-16 md:pb-8">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-6 text-sm text-gray-600">
            <Link href="/" className="hover:underline">Home</Link>
            <span className="mx-2">/</span>
            <span>Ons verhaal</span>
          </nav>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          >
            <h1 className={`${dmSerif.className} text-[#5E3C44] text-3xl md:text-4xl leading-tight mb-2`}>
              Ons verhaal
            </h1>
            <p className="text-lg leading-relaxed font-medium">Dromen. Delen. Herinneren.</p>
            <div className="mt-4 space-y-2">
              <p className="leading-relaxed">Bij Trouly geloven we dat geven persoonlijk mag voelen.</p>
              <p className="leading-relaxed">Dat een cadeau niet draait om de prijs, maar om het gebaar. Iets dat past bij wie jullie zijn en wat jullie samen delen.</p>
            </div>
          </motion.div>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-6 md:px-0 mt-4 md:mt-6 mb-24 space-y-16">
        {/* Story */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="space-y-6"
        >
          <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl md:text-3xl leading-tight`}>
            Van idee naar Trouly
          </h2>
          <div className="space-y-3">
            <p className="leading-relaxed">In Nederland misten we iets.</p>
            <p className="leading-relaxed">Er waren genoeg cadeaulijsten, maar geen enkele voelde echt persoonlijk.</p>
            <p className="leading-relaxed">Veel platforms werkten prima, maar misten warmte, stijl en karakter.</p>
            <p className="leading-relaxed">Trouly is ontstaan vanuit de wens om dat te veranderen. We wilden een plek bouwen die aanvoelt als jullie verhaal: eerlijk, mooi vormgegeven en bewust. Een trouwcadeaulijst die niet commercieel aanvoelt, maar oprecht.</p>
          </div>
        </motion.section>

        {/* Sustainable */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="space-y-4"
        >
          <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl md:text-3xl leading-tight`}>Bewust en duurzaam</h2>
          <div className="space-y-3">
            <p className="leading-relaxed">Trouly gaat over cadeaus met betekenis. Over herinneringen die blijven.</p>
            <p className="leading-relaxed">Een diner bij zonsondergang. Een weekend in de natuur. Een moment dat je samen bewaart in plaats van iets dat verstoft in de kast.</p>
            <p className="leading-relaxed">We kiezen voor eenvoud, voor duurzaamheid en voor geven dat goed voelt. Voor jullie én voor de wereld om jullie heen.</p>
          </div>
        </motion.section>

        {/* Principles */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        >
          <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl md:text-3xl leading-tight mb-4`}>Waar we voor staan</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Principle icon={<Heart className="h-4 w-4" />} title="Persoonlijk boven perfect" text="Elke lijst vertelt een eigen verhaal." />
            <Principle icon={<ShieldCheck className="h-4 w-4" />} title="Eerlijk en transparant" text="Geen verborgen kosten of kleine letters." />
            <Principle icon={<Flower2 className="h-4 w-4" />} title="Duurzaam en bewust" text="Cadeaus die blijven, voor mensen en momenten." />
            <Principle icon={<Lock className="h-4 w-4" />} title="Eigenaarschap en privacy" text="Jullie data blijft van jullie." />
            <Principle icon={<Landmark className="h-4 w-4" />} title="Nederlands ontwerp" text="Ontstaan uit gevoel, gebouwd met zorg." />
          </div>
        </motion.section>

        {/* CTA */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="text-center"
        >
          <div className="rounded-3xl bg-gradient-to-r from-[#5E3C44] to-[#4B2F36] p-8">
            <h3 className={`${dmSerif.className} text-white text-2xl leading-tight`}>Onze belofte</h3>
            <div className="mt-2 text-white/90 space-y-2">
              <p className="leading-relaxed">Met Trouly wordt geven iets moois om te delen.</p>
              <p className="leading-relaxed">Niet alleen tijdens jullie bruiloft, maar ook in de herinneringen die daarna blijven bestaan.</p>
              <p className="leading-relaxed font-medium">Dromen. Delen. Herinneren. Dat is waar Trouly voor staat.</p>
            </div>
            <Link
              href="/aanmelden"
              className="mt-5 inline-block rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#5E3C44] hover:bg-white/90"
            >
              Start Gratis
            </Link>
          </div>
        </motion.section>
      </div>
    </main>
  );
}
