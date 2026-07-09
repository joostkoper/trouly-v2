import { Inter } from "next/font/google";
import "./globals.css";
import { RegistryAwareLayout } from '@/components/layout/registry-aware-layout';
import { Suspense } from 'react';
import { SessionSync } from '@/components/auth/session-sync';
import { AnalyticsLoader } from '@/components/analytics/analytics-loader';
import { SiteNavigationJsonLd } from '@/components/seo/SiteNavigationJsonLd';

const inter = Inter({
  subsets: ["latin"],
});

export const metadata = {
  title: "Trouly | De mooiste trouwcadeaulijst – Dromen, delen en herinneren",
  description:
    "Ontwerp jullie persoonlijke trouwcadeaulijst, met belevenissen en cadeaus die jullie bruiloft onvergetelijk maken. Eenvoudig, stijlvol en helemaal van jullie.",
  keywords: "trouwlijst, cadeaulijst, bruiloft, trouwen, nederland, gratis",
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon.png", type: "image/png" },
      { url: "/favicon.ico", type: "image/x-icon" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="nl" suppressHydrationWarning>
      <head>
        {/* Explicit favicon links for broader crawler support */}
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="shortcut icon" href="/favicon.ico" />
        <link rel="manifest" href="/site.webmanifest" />

        {/* Structured data */}
        <script
          type="application/ld+json"
          // Organization
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: 'Trouly',
              url: 'https://www.trouly.nl',
              logo: 'https://www.trouly.nl/Logo/Logo%20Trouly%20BrownTransparant.png',
              inLanguage: 'nl-NL',
              sameAs: [
                'https://www.instagram.com/trouly.nl',
                'https://www.facebook.com/trouly',
              ],
            }),
          }}
        />
        <script
          type="application/ld+json"
          // WebSite with search action
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              url: 'https://www.trouly.nl/',
              name: 'Trouly',
              inLanguage: 'nl-NL',
              potentialAction: {
                '@type': 'SearchAction',
                target: 'https://www.trouly.nl/zoeken?q={search_term_string}',
                'query-input': 'required name=search_term_string',
              },
            }),
          }}
        />
        <script
          type="application/ld+json"
          // BreadcrumbList (homepage)
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                {
                  '@type': 'ListItem',
                  position: 1,
                  name: 'Home',
                  item: 'https://www.trouly.nl/',
                },
              ],
            }),
          }}
        />
      </head>
      <body
        suppressHydrationWarning
        className={`${inter.className} antialiased min-h-screen flex flex-col overflow-x-visible`}
      >
        {/* Global session sync across tabs for auth verification */}
        <SessionSync />
        <RegistryAwareLayout>
          {children}
        </RegistryAwareLayout>
        {/* Site-wide navigation JSON-LD on non-home routes */}
        <SiteNavigationJsonLd />
        {/* Conditionally load analytics based on consent */}
        <Suspense fallback={null}>
          <AnalyticsLoader />
        </Suspense>
      </body>
    </html>
  );
}
