'use client';

import { usePathname } from 'next/navigation';

export function SiteNavigationJsonLd() {
  const pathname = usePathname();
  const isHome = pathname === '/';

  if (isHome) return null;

  const base = 'https://www.trouly.nl';
  const items = [
    { name: 'Hoe werkt het', url: `${base}/hoe-werkt-het` },
    { name: 'Ons verhaal', url: `${base}/ons-verhaal` },
    { name: 'Prijzen', url: `${base}/prijzen` },
  ];

  const jsonLd = items.map((it) => ({
    '@context': 'https://schema.org',
    '@type': 'SiteNavigationElement',
    name: it.name,
    url: it.url,
  }));

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

