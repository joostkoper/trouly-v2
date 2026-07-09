'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { DM_Serif_Display } from 'next/font/google';

const dmSerif = DM_Serif_Display({ subsets: ['latin'], weight: '400' });

export default function DisclaimerClient() {
  return (
    <main className="text-[#333]">
      <section className="bg-gradient-to-b from-gray-100 to-white">
        <div className="mx-auto max-w-3xl px-6 md:px-0 py-10 md:py-16">
          <nav aria-label="Breadcrumb" className="mb-6 text-sm text-gray-600">
            <Link href="/" className="hover:underline">Home</Link>
            <span className="mx-2">/</span>
            <span>Disclaimer</span>
          </nav>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }}>
            <h1 className={`${dmSerif.className} text-[#5E3C44] text-3xl md:text-4xl leading-tight mb-2`}>Disclaimer</h1>
          </motion.div>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-6 md:px-0 mt-16 mb-24">
        <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }} className="space-y-8">
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>1. Algemeen</h2>
            <p className="leading-relaxed">De inhoud van Trouly.nl is met de grootst mogelijke zorg samengesteld. Desondanks kan Trouly niet garanderen dat alle informatie volledig, juist of actueel is.</p>
            <p className="leading-relaxed">Trouly is niet aansprakelijk voor schade van welke aard dan ook die voortvloeit uit het gebruik van de website, de daarop vermelde informatie of tijdelijke onbeschikbaarheid van het platform.</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>2. Externe links</h2>
            <p className="leading-relaxed">Trouly bevat verwijzingen naar websites van derden. Deze links zijn uitsluitend opgenomen ter informatie van de gebruiker. Trouly heeft geen controle over de inhoud of werking van deze websites en aanvaardt geen aansprakelijkheid daarvoor.</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>3. Intellectuele eigendom</h2>
            <p className="leading-relaxed">Alle rechten van intellectuele eigendom met betrekking tot de inhoud en opmaak van Trouly.nl, waaronder logo’s, teksten en afbeeldingen, behoren toe aan Trouly of haar licentiegevers. Vermenigvuldiging of openbaarmaking zonder toestemming is niet toegestaan.</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>4. Inspiratie en ontwerp</h2>
            <p className="leading-relaxed">Het ontwerp en de gebruikerservaring van Trouly zijn met zorg samengesteld en geïnspireerd op hedendaagse trends in webdesign binnen de trouw- en cadeaulijstsector.</p>
            <p className="leading-relaxed">Alle gebruikte ontwerpen, afbeeldingen en componenten zijn door Trouly ontwikkeld, aangepast of vrij beschikbaar onder geldende licenties. Eventuele gelijkenissen met andere websites of merken zijn toevallig of gebaseerd op algemeen toegepaste ontwerpprincipes.</p>
            <p className="leading-relaxed">Indien iemand van mening is dat een onderdeel van Trouly inbreuk maakt op intellectuele eigendomsrechten, kan contact worden opgenomen via <a className="underline" href="mailto:contact@trouly.nl">contact@trouly.nl</a>, waarna het verzoek zorgvuldig zal worden beoordeeld.</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>5. Toepasselijk recht</h2>
            <p className="leading-relaxed">Op deze disclaimer is Nederlands recht van toepassing. Geschillen worden bij uitsluiting voorgelegd aan de bevoegde rechter te Amsterdam.</p>
          </div>
        </motion.section>
      </div>
    </main>
  );
}
