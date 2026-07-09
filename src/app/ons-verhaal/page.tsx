export const metadata = {
  title: 'Ons verhaal – Waarom we Trouly bouwen',
  description: 'Trouly is gemaakt om geven persoonlijker te maken. Lees ons verhaal, onze waarden en hoe we samen met stellen een betere cadeaulijst bouwden.',
  keywords: 'ons verhaal, over trouly, missie, waarden, trouwcadeaulijst nederland',
  alternates: {
    canonical: 'https://www.trouly.nl/ons-verhaal',
  },
  robots: { index: true, follow: true },
};

import OnsVerhaalClient from './OnsVerhaalClient';

export default function OnsVerhaalPage() {
  return <OnsVerhaalClient />;
}
