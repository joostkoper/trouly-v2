'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { DM_Serif_Display } from 'next/font/google';

const dmSerif = DM_Serif_Display({ subsets: ['latin'], weight: '400' });

export default function AlgemeneVoorwaardenClient() {
  return (
    <main className="text-[#333]">
      {/* Hero with breadcrumb */}
      <section className="bg-gradient-to-b from-gray-100 to-white">
        <div className="mx-auto max-w-3xl px-6 md:px-0 py-10 md:py-16">
          <nav aria-label="Breadcrumb" className="mb-6 text-sm text-gray-600">
            <Link href="/" className="hover:underline">Home</Link>
            <span className="mx-2">/</span>
            <span>Algemene voorwaarden</span>
          </nav>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          >
            <h1 className={`${dmSerif.className} text-[#5E3C44] text-3xl md:text-4xl leading-tight mb-2`}>
              Algemene voorwaarden
            </h1>
          </motion.div>
        </div>
      </section>

      {/* Body */}
      <div className="mx-auto max-w-3xl px-6 md:px-0 mt-16 mb-24 space-y-10">
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="space-y-8"
        >
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>1. Definities</h2>
            <p className="leading-relaxed">In deze algemene voorwaarden wordt verstaan onder:</p>
            <p className="leading-relaxed"><strong>Trouly:</strong> de exploitant van het online platform Trouly.nl, waarop koppels hun trouwcadeaulijst kunnen samenstellen en delen met gasten.</p>
            <p className="leading-relaxed"><strong>Gebruiker:</strong> iedere natuurlijke persoon die gebruikmaakt van het platform, zowel koppels als gasten.</p>
            <p className="leading-relaxed"><strong>Account:</strong> de persoonlijke omgeving van een gebruiker op Trouly.nl.</p>
            <p className="leading-relaxed"><strong>Dienst:</strong> het aanbieden van een digitaal platform waarmee koppels hun cadeaulijst kunnen beheren en betalingen kunnen ontvangen via Stripe.</p>
          </div>

          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>2. Toepasselijkheid</h2>
            <p className="leading-relaxed">Deze voorwaarden zijn van toepassing op ieder gebruik van Trouly.nl en op alle overeenkomsten tussen Trouly en gebruikers. Door gebruik te maken van het platform verklaart de gebruiker kennis te hebben genomen van deze voorwaarden en hiermee akkoord te gaan.</p>
          </div>

          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>3. Gebruik van het platform</h2>
            <p className="leading-relaxed">Gebruikers dienen minimaal 18 jaar oud te zijn om een account aan te maken.</p>
            <p className="leading-relaxed">Gebruikers zijn verantwoordelijk voor de juistheid van de gegevens die zij verstrekken.</p>
            <p className="leading-relaxed">Het is niet toegestaan om:</p>
            <ul className="list-disc ml-6 leading-relaxed space-y-1">
              <li>onjuiste of misleidende informatie te plaatsen;</li>
              <li>het platform te gebruiken voor frauduleuze doeleinden;</li>
              <li>software of scripts te gebruiken die de werking van Trouly kunnen beïnvloeden.</li>
            </ul>
            <p className="leading-relaxed">Trouly behoudt zich het recht voor om accounts te verwijderen of te blokkeren bij overtreding van deze voorwaarden.</p>
          </div>

          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>4. Betalingen en service fee</h2>
            <p className="leading-relaxed">Betalingen via Trouly verlopen uitsluitend via Stripe.</p>
            <p className="leading-relaxed">Trouly rekent bij bijdragen via Stripe een vaste servicekost van 3,5%. Deze dekt de Stripe-kosten en platformkosten. Het resterende bedrag wordt rechtstreeks doorgestort naar het gekoppelde account van het koppel.</p>
            <p className="leading-relaxed">Trouly is geen partij bij de betalingsovereenkomst tussen de gast en het koppel, maar faciliteert enkel de betaling via Stripe.</p>
            <p className="leading-relaxed">Trouly is niet aansprakelijk voor storingen, terugboekingen of vertragingen die ontstaan door Stripe of andere betaalproviders.</p>
          </div>

          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>5. Aansprakelijkheid</h2>
            <p className="leading-relaxed">Trouly besteedt veel zorg aan een betrouwbare en veilige werking van het platform, maar garandeert geen ononderbroken of foutloze werking.</p>
            <p className="leading-relaxed">Trouly is niet aansprakelijk voor schade die voortvloeit uit:</p>
            <ul className="list-disc ml-6 leading-relaxed space-y-1">
              <li>onjuist gebruik van het platform;</li>
              <li>technische storingen of onderbrekingen;</li>
              <li>fouten in door gebruikers verstrekte informatie;</li>
              <li>storingen bij derde partijen zoals Stripe of Supabase.</li>
            </ul>
            <p className="leading-relaxed">De aansprakelijkheid van Trouly is in alle gevallen beperkt tot het bedrag dat door de service fee van de betreffende transactie is verkregen.</p>
          </div>

          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>6. Intellectuele eigendom</h2>
            <p className="leading-relaxed">Alle rechten op de software, teksten, afbeeldingen, ontwerpen, handelsnamen en logo’s van Trouly behoren toe aan Trouly of haar licentiegevers.</p>
            <p className="leading-relaxed">Het is niet toegestaan onderdelen van Trouly te kopiëren, te hergebruiken of te verspreiden zonder voorafgaande schriftelijke toestemming.</p>
          </div>

          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>7. Privacy en cookies</h2>
            <p className="leading-relaxed">Bij het gebruik van Trouly worden persoonsgegevens verwerkt in overeenstemming met het Privacybeleid en het Cookiebeleid, beschikbaar via:</p>
            <p className="leading-relaxed"><Link className="underline" href="/privacybeleid">trouly.nl/privacybeleid</Link></p>
            <p className="leading-relaxed"><Link className="underline" href="/cookiebeleid">trouly.nl/cookiebeleid</Link></p>
          </div>

          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>8. Wijzigingen</h2>
            <p className="leading-relaxed">Trouly behoudt zich het recht voor deze voorwaarden aan te passen. De actuele versie is altijd te vinden op <Link className="underline" href="/algemene-voorwaarden">trouly.nl/algemene-voorwaarden</Link>.</p>
          </div>

          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>9. Toepasselijk recht</h2>
            <p className="leading-relaxed">Op deze voorwaarden is Nederlands recht van toepassing. Geschillen worden bij uitsluiting voorgelegd aan de bevoegde rechter te Amsterdam.</p>
          </div>
        </motion.section>
      </div>
    </main>
  );
}
