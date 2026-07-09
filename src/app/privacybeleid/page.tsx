export const metadata = {
  title: 'Privacybeleid – Trouly',
  description: 'Lees hoe Trouly met jouw gegevens omgaat. Transparant, privacyvriendelijk en met respect voor jouw keuzes.',
  keywords: 'privacybeleid, trouly privacy, gegevensverwerking, AVG, GDPR',
  robots: { index: false, follow: false },
};
import PrivacybeleidClient from './PrivacybeleidClient';

export default function PrivacybeleidPage() {
  return <PrivacybeleidClient />;
}
