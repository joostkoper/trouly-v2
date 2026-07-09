import { LandingPage } from '@/components/home/LandingPage';

export const metadata = {
  title: 'Trouly | De mooiste trouwcadeaulijst – Dromen, delen en herinneren',
  description:
    'Ontwerp jullie persoonlijke trouwcadeaulijst, met belevenissen en cadeaus die jullie bruiloft onvergetelijk maken. Eenvoudig, stijlvol en helemaal van jullie.',
  alternates: {
    canonical: 'https://www.trouly.nl',
  },
  robots: { index: true, follow: true },
};

export default function Home() {
  return <LandingPage />;
}
