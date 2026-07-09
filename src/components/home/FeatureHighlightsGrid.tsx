'use client';
import { Gift, Image as ImageIcon, Lock, Palette, Type, Globe, Banknote, CreditCard, Heart } from 'lucide-react';

type Item = { icon: React.ComponentType<React.SVGProps<SVGSVGElement>>; title: string; text: string };

const items: Item[] = [
  {
    icon: Gift,
    title: 'Prachtige cadeaulijst',
    text: 'Maak een persoonlijke lijst met foto’s, kleuren en teksten die jullie verhaal vertellen.',
  },
  {
    icon: ImageIcon,
    title: 'Omslag in stijl',
    text: 'Kies een cover en typografie die perfect aansluit bij jullie trouwstijl.',
  },
  {
    icon: Palette,
    title: 'Design thema’s',
    text: 'Wissel moeiteloos tussen moderne, klassieke of romantische stijlen.',
  },
  {
    icon: Type,
    title: 'Fonts met karakter',
    text: 'Van sierlijk en romantisch tot strak en modern — kies wat bij jullie past.',
  },
  {
    icon: Banknote,
    title: 'Automatisch op je rekening',
    text: 'Ontvang bijdragen op jullie eigen bankrekening, zonder tussenpartij of gedoe.',
  },
  {
    icon: CreditCard,
    title: 'Alle betaalmethodes',
    text: 'Gasten betalen eenvoudig via iDEAL, creditcard of internationale opties.',
  },
  {
    icon: Lock,
    title: 'Privé of openbaar',
    text: 'Deel veilig met een wachtwoord of eenvoudig via een elegante link.',
  },
  {
    icon: Globe,
    title: 'Persoonlijke website',
    text: 'Een eigen online plek, volledig in de sfeer van jullie bruiloft.',
  },
  {
    icon: Heart,
    title: 'Gepersonaliseerde bedankjes',
    text: 'Stuur automatisch een warme dankboodschap of maak er iets persoonlijks van.',
  },
];

export default function FeatureHighlightsGrid() {
  const mobileAllowed = new Set<string>([
    'Prachtige cadeaulijst',
    'Omslag in stijl',
    'Automatisch op je rekening',
    'Privé of openbaar',
    'Persoonlijke website',
  ]);
  return (
    <section className="py-12 md:py-16">
      <div className="mx-auto max-w-6xl px-4">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => {
            const Icon = it.icon;
            const mobileHide = !mobileAllowed.has(it.title);
            return (
              <div
                key={it.title}
                className={`${mobileHide ? 'hidden sm:block' : ''} rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-lg`}
              >
                <div className="mb-3 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100">
                    <Icon className="h-5 w-5 text-gray-600" aria-hidden />
                  </div>
                  <h3 className="text-base font-semibold text-gray-900">{it.title}</h3>
                </div>
                <p className="text-sm text-gray-600">{it.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
