'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { DM_Serif_Display } from 'next/font/google';

const dmSerif = DM_Serif_Display({ subsets: ['latin'], weight: '400' });

export default function CookiebeleidClient() {
  return (
    <main className="text-[#333]">
      <section className="bg-gradient-to-b from-gray-100 to-white">
        <div className="mx-auto max-w-3xl px-6 md:px-0 py-10 md:py-16">
          <nav aria-label="Breadcrumb" className="mb-6 text-sm text-gray-600">
            <Link href="/" className="hover:underline">Home</Link>
            <span className="mx-2">/</span>
            <span>Cookiebeleid</span>
          </nav>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }}>
            <h1 className={`${dmSerif.className} text-[#5E3C44] text-3xl md:text-4xl leading-tight mb-2`}>Cookiebeleid</h1>
          </motion.div>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-6 md:px-0 mt-16 mb-24">
        <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }} className="space-y-8">
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>1. Inleiding</h2>
            <p className="leading-relaxed">Trouly gebruikt cookies om de website goed te laten functioneren, het gebruik te analyseren en gepersonaliseerde inhoud te tonen.</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>2. Wat zijn cookies?</h2>
            <p className="leading-relaxed">Cookies zijn kleine tekstbestanden die bij het bezoek aan een website op uw apparaat worden opgeslagen. Ze zorgen ervoor dat de website naar behoren werkt en dat voorkeuren worden onthouden.</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>3. Soorten cookies die Trouly gebruikt</h2>
            <ul className="list-disc ml-6 leading-relaxed space-y-1">
              <li><strong>Functionele cookies:</strong> noodzakelijk voor de werking van de website.</li>
              <li><strong>Analytische cookies:</strong> meten en analyseren het gebruik van Trouly.nl via Google Analytics en Vercel Analytics.</li>
              <li><strong>Marketingcookies:</strong> met behulp van Meta Pixel kan Trouly haar diensten beter afstemmen op de doelgroep.</li>
            </ul>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>4. Toestemming</h2>
            <p className="leading-relaxed">Bij het eerste bezoek aan Trouly.nl wordt gevraagd akkoord te gaan met het plaatsen van cookies. Gebruikers kunnen deze toestemming op elk moment wijzigen of intrekken via de browserinstellingen.</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>5. Cookies beheren</h2>
            <p className="leading-relaxed">Gebruikers kunnen cookies verwijderen of blokkeren via de instellingen van hun browser. Sommige functies van de website kunnen dan mogelijk minder goed werken.</p>
          </div>
          <div className="space-y-3">
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl leading-tight`}>6. Meer informatie</h2>
            <p className="leading-relaxed">Meer informatie over het gebruik van persoonsgegevens is te vinden in het <Link className="underline" href="/privacybeleid">Privacybeleid</Link>.</p>
          </div>
        </motion.section>
      </div>
    </main>
  );
}
