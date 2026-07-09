export const metadata = {
  title: 'Prijzen & kosten | Trouly – Eerlijk geprijsd, voor altijd van jullie',
  description:
    'Bij Trouly betaal je éénmalig €59 om je cadeaulijst te activeren. Geen abonnementen, geen verborgen kosten – gewoon eerlijk en veilig.',
  keywords:
    'prijzen trouly, servicekosten, transactiekosten, iDEAL kosten, platformkosten, honeymoon registry',
  alternates: {
    canonical: 'https://www.trouly.nl/prijzen',
  },
  robots: { index: true, follow: true },
};
import PricingPageClient from './PricingPageClient';

export default function Pricing() {
  return <PricingPageClient />;
}
