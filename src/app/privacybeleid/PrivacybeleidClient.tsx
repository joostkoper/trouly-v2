'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { DM_Serif_Display } from 'next/font/google';

const dmSerif = DM_Serif_Display({ subsets: ['latin'], weight: '400' });

export default function PrivacybeleidClient() {
  return (
    <main className="text-[#333]">
      <section className="bg-gradient-to-b from-gray-100 to-white">
        <div className="mx-auto max-w-3xl px-6 md:px-0 py-10 md:py-16">
          <nav aria-label="Breadcrumb" className="mb-6 text-sm text-gray-600">
            <Link href="/" className="hover:underline">Home</Link>
            <span className="mx-2">/</span>
            <span>Privacybeleid</span>
          </nav>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }}>
            <h1 className={`${dmSerif.className} text-[#5E3C44] text-3xl md:text-4xl leading-tight mb-2`}>Privacybeleid</h1>
          </motion.div>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-6 md:px-0 mt-16 mb-24">
        <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }} className="space-y-8">
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>1. Inleiding</h2>
            <p className="leading-relaxed">Trouly hecht veel waarde aan de bescherming van persoonsgegevens. In dit beleid wordt uitgelegd welke gegevens worden verzameld, waarom dit gebeurt en hoe deze gegevens worden beschermd.</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>2. Verantwoordelijke</h2>
            <p className="leading-relaxed">Trouly is verantwoordelijk voor de verwerking van persoonsgegevens in de zin van de Algemene Verordening Gegevensbescherming (AVG).</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>3. Gegevens die worden verwerkt</h2>
            <p className="leading-relaxed">Trouly kan de volgende gegevens verwerken:</p>
            <ul className="list-disc ml-6 leading-relaxed space-y-1">
              <li>naam, e-mailadres en wachtwoord (bij registratie);</li>
              <li>betaalinformatie via Stripe (niet opgeslagen door Trouly zelf);</li>
              <li>gegevens over bijdragen aan cadeaus;</li>
              <li>technische gegevens zoals IP-adres, browser en apparaattype;</li>
              <li>statistische gegevens via Google Analytics, Vercel Analytics en Meta Pixel.</li>
            </ul>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>4. Doeleinden van de verwerking</h2>
            <p className="leading-relaxed">Trouly verwerkt persoonsgegevens om:</p>
            <ul className="list-disc ml-6 leading-relaxed space-y-1">
              <li>gebruikersaccounts te beheren;</li>
              <li>betalingen veilig te faciliteren via Stripe;</li>
              <li>communicatie mogelijk te maken tussen Trouly en gebruikers;</li>
              <li>de werking en veiligheid van het platform te verbeteren;</li>
              <li>statistieken en gebruiksanalyses uit te voeren.</li>
            </ul>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>5. Rechtsgrond</h2>
            <p className="leading-relaxed">De verwerking van persoonsgegevens vindt plaats op basis van:</p>
            <ul className="list-disc ml-6 leading-relaxed space-y-1">
              <li>toestemming van de gebruiker;</li>
              <li>uitvoering van een overeenkomst (gebruik van het platform);</li>
              <li>wettelijke verplichting;</li>
              <li>gerechtvaardigd belang (optimalisatie van de dienstverlening).</li>
            </ul>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>6. Bewaartermijnen</h2>
            <p className="leading-relaxed">Gegevens worden niet langer bewaard dan noodzakelijk voor het doel waarvoor ze zijn verzameld, tenzij een wettelijke verplichting anders voorschrijft.</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>7. Delen van gegevens</h2>
            <p className="leading-relaxed">Trouly deelt gegevens uitsluitend met partijen die nodig zijn voor de uitvoering van haar diensten, zoals:</p>
            <ul className="list-disc ml-6 leading-relaxed space-y-1">
              <li>Stripe (betalingsverwerking)</li>
              <li>Supabase (hosting en opslag)</li>
              <li>Google / Meta / Vercel (analytics en performance)</li>
            </ul>
            <p className="leading-relaxed">Deze partijen verwerken gegevens in overeenstemming met de AVG en hebben passende beveiligingsmaatregelen getroffen.</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>8. Beveiliging</h2>
            <p className="leading-relaxed">Trouly neemt passende technische en organisatorische maatregelen om persoonsgegevens te beschermen tegen verlies, misbruik en ongeoorloofde toegang.</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>9. Rechten van betrokkenen</h2>
            <p className="leading-relaxed">Gebruikers hebben recht op inzage, correctie, verwijdering, dataportabiliteit, beperking van verwerking en het intrekken van toestemming. Verzoeken kunnen worden gericht aan <a className="underline" href="mailto:contact@trouly.nl">contact@trouly.nl</a>.</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>10. Cookies</h2>
            <p className="leading-relaxed">Trouly gebruikt cookies zoals beschreven in het <Link className="underline" href="/cookiebeleid">Cookiebeleid</Link>.</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>11. Klachten</h2>
            <p className="leading-relaxed">Gebruikers die van mening zijn dat Trouly onzorgvuldig omgaat met persoonsgegevens, kunnen een klacht indienen bij de Autoriteit Persoonsgegevens.</p>
          </div>
        </motion.section>
      </div>
    </main>
  );
}
