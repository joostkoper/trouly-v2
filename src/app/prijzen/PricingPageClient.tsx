'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { DM_Serif_Display } from 'next/font/google';
import { Gift, CreditCard, Lock, Mail, Check, Heart, ShieldCheck, Flower2 } from 'lucide-react';

const dmSerif = DM_Serif_Display({ subsets: ['latin'], weight: '400' });

export default function PricingPageClient() {
  const faqs = [
    {
      q: 'Waarom kiezen stellen voor Trouly?',
      a: [
        'Trouly is gemaakt voor stellen die liever belevenissen dan spullen verzamelen.',
        'Het platform maakt geven persoonlijk, stijlvol en bewust.',
        'Geen verkooppartners of winkelketens, maar een Nederlandse oplossing die draait om herinneringen die blijven.'
      ].join('\n\n')
    },
    {
      q: 'Wanneer betalen we de activatie?',
      a: [
        'Je kunt alles eerst gratis aanmaken en ontwerpen.',
        'Pas wanneer je klaar bent om de lijst te delen met gasten betaal je de activatie.',
        'Daarna blijft jullie lijst onbeperkt online, zodat gasten ook na de bruiloft kunnen bijdragen.'
      ].join('\n\n')
    },
    {
      q: 'Zijn de betalingen veilig en hoe lang duurt het voordat we geld ontvangen?',
      a: [
        'Ja. Alle betalingen worden beveiligd verwerkt via een erkende Europese betaalprovider.',
        'De bijdragen worden rechtstreeks doorgestuurd naar jullie gekoppelde rekening zonder tussenpartijen.',
        'De eerste uitbetaling duurt meestal vijf tot zeven werkdagen. Daarna volgen betalingen automatisch binnen drie tot vijf werkdagen na elke bijdrage.'
      ].join('\n\n')
    },
    {
      q: 'Hoe werken de transactiekosten?',
      a: [
        'Bij elke bijdrage gelden transactiekosten van 3,5 procent.',
        'Dit bedrag dekt de kosten voor veilige betaalverwerking, fraude­bescherming en onderhoud van het platform.',
        'Jullie kunnen zelf kiezen wie deze kosten betaalt: jullie gasten of jullie zelf.',
        'De kosten worden altijd transparant weergegeven bij elke bijdrage, zodat iedereen weet waar hij aan toe is.'
      ].join('\n\n')
    },
    {
      q: 'Kan ik Trouly eerst proberen?',
      a: [
        'Ja. Je kunt alles aanmaken, vormgeven en vullen met belevenissen zonder te betalen.',
        'Zo zie je precies hoe Trouly werkt voordat je beslist om te delen met gasten.'
      ].join('\n\n')
    }
  ];

  return (
    <main className="text-[#333]">
      {/* Hero background */}
      <section className="bg-gradient-to-b from-gray-100 to-white">
        <div className="mx-auto max-w-3xl px-6 md:px-0 py-10 md:py-16">
          {/* Breadcrumb removed on pricing page */}

          {/* Hero Card (styled like activation overlay) */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="bg-white rounded-2xl shadow-2xl p-10 text-center"
          >
            <h1 className={`${dmSerif.className} text-[#5E3C44] text-3xl md:text-4xl leading-tight mb-3`}>
              Voor herinneringen die blijven
            </h1>
            <div className="text-neutral-700 leading-relaxed max-w-2xl mx-auto mb-6">
              <p>Trouly helpt koppels bijdragen ontvangen voor momenten die betekenis hebben.</p>
              <p>Gratis om te starten en éénmalig te activeren. Eerlijk, stijlvol en duurzaam.</p>
            </div>

            {/* Price block */}
            <div className="flex justify-center items-end gap-2 mb-2">
              <p className="text-5xl font-bold text-[#6E4B3A]">€59</p>
            </div>
            <div className="mb-8">
              <span className="inline-block border border-neutral-300 rounded-full px-3 py-1 text-xs text-neutral-600">Eenmalige activatie</span>
            </div>

            {/* Icon cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-8 text-sm text-neutral-600">
              <div className="border rounded-xl p-4 text-left">
                <Gift className="h-5 w-5 text-neutral-600 mb-2" />
                <p className="font-medium text-[#3E2C23]">Cadeaus</p>
                <p className="text-xs text-neutral-600 mt-1">Ontvang bijdragen voor jullie belevenissen.</p>
              </div>
              <div className="border rounded-xl p-4 text-left">
                <CreditCard className="h-5 w-5 text-neutral-600 mb-2" />
                <p className="font-medium text-[#3E2C23]">Eenvoudig</p>
                <p className="text-xs text-neutral-600 mt-1">Betalingen via iDEAL, creditcard en meer.</p>
              </div>
              <div className="border rounded-xl p-4 text-left">
                <Lock className="h-5 w-5 text-neutral-600 mb-2" />
                <p className="font-medium text-[#3E2C23]">Veilig</p>
                <p className="text-xs text-neutral-600 mt-1">Beveiligde verwerking op jullie rekening.</p>
              </div>
              <div className="border rounded-xl p-4 text-left">
                <Mail className="h-5 w-5 text-neutral-600 mb-2" />
                <p className="font-medium text-[#3E2C23]">Bedankje</p>
                <p className="text-xs text-neutral-600 mt-1">Laat gasten een warm bericht achterlaten.</p>
              </div>
            </div>

            <p className="text-sm text-neutral-600 mb-6">Steeds meer koppels gebruiken Trouly om hun belevenissen te delen met familie en vrienden.</p>

            <div>
              <Link href="/aanmelden" className="inline-flex items-center justify-center rounded-xl bg-[#5E3C44] hover:bg-[#4A2D35] text-white px-6 py-3 font-semibold">
                Start Gratis
              </Link>
            </div>
            <div className="mt-4 text-xs text-neutral-500 border rounded-xl p-3 leading-relaxed font-semibold">
              Bij elke bijdrage aan jullie cadeaulijst worden 3,5% transactiekosten gerekend, veilig verwerkt via Stripe. Dit dekt beveiligde betalingen, fraudebescherming en een zorgeloze afhandeling.
            </div>
          </motion.div>
        </div>
      </section>

      {/* Sections */}
      <div className="mx-auto max-w-4xl px-6 md:px-0 mt-16 mb-24 space-y-16">
        {/* Social proof under hero */}
        <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: 'easeOut' }}>
          <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl md:text-3xl leading-tight mb-2`}>Steeds meer koppels gebruiken Trouly om hun belevenissen te delen.</h2>
          <p className="text-neutral-700 mb-6">Trouly wordt gebruikt door koppels die waarde hechten aan eenvoud, stijl en betekenis.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { t: '“Trouly maakte onze cadeaulijst persoonlijk en stijlvol. Alles voelde doordacht en precies passend bij onze bruiloft.”', n: 'Lisa & Tom' },
              { t: '“Eenvoudig, elegant en helemaal ons. Onze gasten vonden het geweldig hoe persoonlijk alles aanvoelde.”', n: 'Ana & Miguel' },
              { t: '“We dachten dat er in Nederland geen mooie cadeaulijst bestond tot we Trouly ontdekten. Eindelijk iets met stijl en gevoel.”', n: 'Sophie & Mark' },
            ].map((x) => (
              <div key={x.n} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
                <p className="text-gray-800 italic mb-4">{x.t}</p>
                <div className="text-yellow-400 mb-2">★★★★★</div>
                <div className="text-sm text-gray-600">— {x.n}</div>
              </div>
            ))}
          </div>
          
        </motion.section>

        {/* Why this is fair section removed per request */}

        {/* Social proof moved above */}

        {/* FAQ (non-collapsible) */}
        <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: 'easeOut' }}>
          <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl md:text-3xl leading-tight mb-2`}>Veelgestelde vragen</h2>
          
          <div className="rounded-2xl border border-gray-200 overflow-hidden bg-white">
            {faqs.map((it, idx) => (
              <div key={it.q} className={idx === 0 ? 'px-5 py-4' : 'px-5 py-4 border-t border-gray-200'}>
                <h3 className="text-sm font-medium text-gray-900 mb-1">{it.q}</h3>
                <p className="text-sm text-gray-700">
                  {it.a.replace(/\n+/g, ' ')}
                </p>
              </div>
            ))}
          </div>
        </motion.section>

        {/* Final CTA */}
        <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: 'easeOut' }} className="text-center">
          <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl md:text-3xl leading-tight mb-2`}>Klaar om jullie Trouly-lijst te starten?</h2>
          <p className="text-neutral-700 mb-6 max-w-2xl mx-auto">Maak vandaag nog je eigen lijst, voeg belevenissen toe en nodig gasten uit om bij te dragen aan herinneringen die blijven.</p>
          <Link href="/aanmelden" className="inline-flex items-center justify-center rounded-xl bg-[#5E3C44] hover:bg-[#4A2D35] text-white px-6 py-3 font-semibold">
            Start Gratis
          </Link>
        </motion.section>
      </div>
    </main>
  );
}
