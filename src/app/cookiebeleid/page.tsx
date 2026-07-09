export const metadata = {
  title: 'Cookiebeleid – Trouly',
  description: 'Ontdek welke cookies Trouly gebruikt en waarom. Kies wat bij je past met duidelijke instellingen.',
  keywords: 'cookiebeleid, cookies, trouly cookies, voorkeuren, analytics',
  robots: { index: false, follow: false },
};
import CookiebeleidClient from './CookiebeleidClient';

export default function CookiebeleidPage() {
  return <CookiebeleidClient />;
}
