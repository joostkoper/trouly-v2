'use client';

import { Heart } from 'lucide-react';

export function HeroScrollText() {
  return (
    <div className="relative z-10 flex items-center justify-center h-screen">
      <div className="max-h-[70vh] overflow-y-auto px-6 py-4 text-white max-w-2xl">
        <div className="space-y-6">
          {/* Headline */}
          <div className="text-center mb-8">
            <Heart className="h-8 w-8 text-[#C9A060] mx-auto mb-4" />
            <h2 className="text-3xl font-bold mb-2">Waarom kiezen voor Trouly?</h2>
            <p className="text-lg opacity-90">De mooiste trouwcadeaulijst van Nederland</p>
          </div>

          {/* Content */}
          <div className="space-y-6 leading-relaxed">
            <p className="text-base">
              Met Trouly maak je eenvoudig de mooiste trouwcadeaulijst van Nederland. Geen gedoe meer met losse wensen of Excel-bestanden – alles staat overzichtelijk op één plek.
            </p>

            <p className="text-base">
              Geef je gasten de vrijheid om te kiezen wat écht bij jullie past. Of het nu gaat om een bijdrage aan jullie huwelijksreis, een uniek cadeau, of simpelweg een envelop: met Trouly kan het allemaal.
            </p>

            <p className="text-base">
              Onze tool is volledig online en super eenvoudig te delen met familie en vrienden. Met één klik stuur je de link via WhatsApp, e-mail of op jullie trouwkaart.
            </p>

            <p className="text-base">
              Trouly zorgt voor een persoonlijke touch. Voeg jullie eigen foto&apos;s, een lief tekstje of zelfs een videoboodschap toe om jullie gasten extra te betrekken.
            </p>

            <p className="text-base">
              En het mooiste? Cadeaus ontvangen wordt zo een herinnering op zich. Elke bijdrage vertelt straks een verhaal dat jullie huwelijk onvergetelijk maakt.
            </p>

            {/* Extra content to make it more scrollable */}
            <p className="text-base">
              Vergeet die verouderde papieren lijsten bij de winkel. Met Trouly maak je in een paar minuten een prachtige, persoonlijke cadeaulijst die je overal kunt beheren.
            </p>

            <p className="text-base">
              Je gasten kunnen gemakkelijk zien wat er nog beschikbaar is, direct reserveren wat ze willen geven, en zelfs een persoonlijk berichtje achterlaten. Geen dubbele cadeaus meer, geen verrassingen achteraf.
            </p>

            <p className="text-base">
              Alles gebeurt online, 24/7 beschikbaar, vanaf elke telefoon of computer. Zo makkelijk kan het zijn.
            </p>

            <p className="text-base">
              Dit is niet zomaar een lijst met spullen. Dit is jullie verhaal! Voeg foto&apos;s toe van jullie mooiste momenten samen, schrijf waarom bepaalde cadeaus speciaal voor jullie zijn.
            </p>

            <p className="text-base mb-8">
              Begin vandaag nog met jullie eigen Trouly. Het is gratis, het duurt maar een paar minuten, en jullie gasten zullen er dol op zijn. Jullie verdienen de mooiste start van jullie leven samen.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
