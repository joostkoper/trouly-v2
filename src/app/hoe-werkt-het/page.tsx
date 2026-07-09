export const metadata = {
  title: 'Hoe werkt Trouly – Cadeaulijst maken in 5 stappen',
  description: 'Zo werkt Trouly: maak in minuten jullie trouwcadeaulijst, personaliseer met foto’s en kleuren, deel met gasten en ontvang bijdragen veilig via iDEAL.',
  keywords: 'hoe werkt trouly, trouwcadeaulijst maken, huwelijkslijst, iDEAL cadeaus, cadeau fonds, honeymoon registry',
  alternates: {
    canonical: 'https://www.trouly.nl/hoe-werkt-het',
  },
  robots: { index: true, follow: true },
};
import HoeWerktHetClient from './HoeWerktHetClient';

export default function HoeWerktHetPage() {
  return <HoeWerktHetClient />;
}
