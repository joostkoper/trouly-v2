export const metadata = {
  title: 'Disclaimer – Trouly',
  description: 'Lees de Trouly disclaimer. We doen ons best om informatie up-to-date en correct te tonen, maar er kunnen geen rechten aan worden ontleend.',
  keywords: 'disclaimer, aansprakelijkheid, informatie, trouly disclaimer',
  robots: { index: false, follow: false },
};

import DisclaimerClient from './DisclaimerClient';

export default function DisclaimerPage() {
  return <DisclaimerClient />;
}
