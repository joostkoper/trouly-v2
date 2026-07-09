'use client';

import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { DM_Serif_Display } from 'next/font/google';

const dmSerif = DM_Serif_Display({ subsets: ['latin'], weight: '400' });

function FeatureBlock({ kicker, title, text, bullets, side = 'left' as 'left' | 'right', imageSrc, imageAlt, imageFit = 'cover' as 'cover' | 'contain', imagePadding = false, imageFramed = true }: { kicker: string; title: string; text: string; bullets?: string[]; side?: 'left' | 'right'; imageSrc?: string; imageAlt?: string; imageFit?: 'cover' | 'contain'; imagePadding?: boolean; imageFramed?: boolean }) {
  const media = imageSrc ? (
    <div className={`order-1 ${side === 'right' ? 'lg:order-2' : 'lg:order-1'} w-full relative overflow-hidden rounded-3xl ${imageFramed ? 'border border-gray-200 bg-white shadow-sm' : ''}`}>
      <div className={`aspect-[16/10] ${imageFramed ? 'bg-white' : ''} flex items-center justify-center ${imagePadding ? 'p-4' : ''}`}>
        <Image
          src={imageSrc}
          alt={imageAlt || title}
          fill
          className={`${imageFit === 'contain' ? 'object-contain' : 'object-cover'} ${imagePadding ? 'rounded-xl' : ''}`}
        />
      </div>
    </div>
  ) : null;

  const copy = (
    <div className={`order-2 ${side === 'right' ? 'lg:order-1' : 'lg:order-2'} max-w-xl`}>
      <div className="text-sm font-semibold uppercase tracking-wider text-[#5E3C44]">{kicker}</div>
      <h3 className={`${dmSerif.className} text-[#5E3C44] text-2xl md:text-3xl mt-1 leading-tight`}>{title}</h3>
      <p className="mt-3 leading-relaxed text-[#333]">{text}</p>
      <ul className="mt-5 space-y-2">
        {bullets?.map((b: string) => (
          <li key={b} className="flex items-center gap-2 text-sm text-[#333] leading-relaxed">
            <span className="h-1.5 w-1.5 rounded-full bg-[#5E3C44]" />
            <span>{b}</span>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className={`grid grid-cols-1 lg:grid-cols-2 items-center gap-10`}
    >
      {media}
      {copy}
    </motion.div>
  );
}

export default function HoeWerktHetClient() {
  return (
    <main className="text-[#333]">
      {/* Hero with breadcrumb */}
      <section className="bg-gradient-to-b from-gray-100 to-white">
        <div className="mx-auto max-w-3xl px-6 md:px-0 py-10 md:py-16">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }}>
            <h1 className={`${dmSerif.className} text-[#5E3C44] text-3xl md:text-4xl leading-tight mb-4`}>Hoe werkt Trouly?</h1>
            <div className="text-lg leading-relaxed space-y-1">
              <p>Maak eenvoudig een lijst vol belevenissen en herinneringen.</p>
              <p>Een bewuste manier om te delen in wat echt waarde heeft.</p>
            </div>
          </motion.div>
        </div>
      </section>

      <section>
        <div className="mx-auto max-w-6xl px-4 md:px-6 py-16">
          <div className="space-y-16">
            <FeatureBlock
              kicker="DESIGN"
              title="Jullie lijst, in jullie stijl"
              text="Kies kleuren, lettertypes en beelden die bij jullie passen. Met een paar eenvoudige keuzes krijgt de pagina precies jullie uitstraling."
              bullets={[
                'Stijlvolle thema’s en layouts',
                'Lettertypes afgestemd op jullie trouwstijl',
                'Beelden en teksten vrij aan te passen',
              ]}
              side="left"
              imageSrc="/images/Coverphoto%20homepage%202.png"
              imageAlt="Trouly coverfoto voorbeeld"
              imageFit="cover"
              imagePadding={false}
            />
            <FeatureBlock
              kicker="CADEAUS"
              title="Cadeaus met gevoel en betekenis"
              text="Selecteer belevenissen die jullie verhaal vertellen. Van kleine gebaren tot onvergetelijke ervaringen, elk cadeau draagt bij aan iets wat jullie samen delen."
              bullets={[
                'Ontdek inspiratie voor persoonlijke cadeaus',
                'Voeg eigen beelden, bedragen en teksten toe',
                'Maak elke bijdrage persoonlijk en oprecht',
              ]}
              side="right"
              imageSrc="/images/Mijn%20cadeaulijst%20homepage.png"
              imageAlt="Voorbeeld cadeaulijst"
              imageFit="cover"
              imagePadding={false}
              imageFramed={false}
            />
            <FeatureBlock
              kicker="BETALINGEN"
              title="Bijdragen veilig ontvangen op jullie rekening"
              text="Gasten kunnen eenvoudig bijdragen met hun favoriete betaalmethode. Alle betalingen worden veilig verwerkt en rechtstreeks op jullie eigen rekening gestort, zonder tussenpartijen of gedoe."
              bullets={[
                'Veilige betalingen met iDEAL, creditcard en meer',
                'Rechtstreeks op jullie gekoppelde rekening',
                'Volledig overzicht van bijdragen in het dashboard',
              ]}
              side="left"
              imageSrc="/images/Dashboad%20betalingen%20homepage%202.png"
              imageAlt="Overzicht betalingen in het dashboard"
              imageFit="contain"
              imagePadding={true}
              imageFramed={true}
            />
            <FeatureBlock
              kicker="DELEN"
              title="Deel jullie lijst in één klik"
              text="Maak jullie cadeaulijst openbaar of houd ‘m privé met een wachtwoord. Delen kan met een persoonlijke link of QR-code, perfect voor uitnodigingen of jullie trouwwebsite."
              bullets={[
                'Deelbare URL met eigen naam',
                'QR-code voor drukwerk of appjes',
                'Privé of openbaar, jullie kiezen',
              ]}
              side="right"
              imageSrc="/images/Delen%20homepage.png"
              imageAlt="Eenvoudig delen met link of QR"
              imageFit="contain"
              imagePadding={true}
            />
          </div>

          {/* CTA */}
          <div className="mt-16 text-center">
            <Link href="/aanmelden" className="inline-block rounded-full bg-[#5E3C44] px-6 py-3 text-white font-semibold hover:bg-[#4A2D35]">
              Start Gratis
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
