'use client';

import { usePathname, useSearchParams } from 'next/navigation';

export function useRegistryRoute() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const routesWithoutChrome = ['/aanmelden', '/inloggen', '/onboarding', '/cadeaus', '/gifts/new', '/cadeau/aanmaken', '/cadeaus/aanmaken', '/mijn-cadeaulijst/bedankt'];
  const routesWithoutFooter = ['/account', '/inloggen', '/cadeaus', '/gifts/new', '/cadeau/aanmaken', '/cadeaus/aanmaken', '/mijn-cadeaulijst/bedankt', '/website/builder'];

  // Define known app routes that should NOT be treated as guest registry routes
  const knownAppRoutes = [
    '/auth', '/help', '/hulp', '/account', '/browse', '/aanmelden', '/inloggen', '/onboarding',
    '/mijn-cadeaulijst', '/gifts', '/cadeaulijst', '/dashboard', '/cadeau', '/admin', '/website',
    '/faq', '/prijzen', '/ons-verhaal', '/hoe-werkt-het',
    '/algemene-voorwaarden', '/privacybeleid', '/cookiebeleid', '/disclaimer'
  ];

  const isKnownAppRoute = knownAppRoutes.some(route => pathname.startsWith(route));

  // Guest registry routes (main + subpages)
  const guestRegistryPattern = /^\/[a-z0-9-]+\/cadeaulijst(?:\/.*)?$/i;
  const isGuestRoute = guestRegistryPattern.test(pathname) && !isKnownAppRoute;

  // Guest gift page
  const isGuestGiftPage = /^\/[a-z0-9-]+\/cadeaulijst\/cadeau\/[^/]+/i.test(pathname);

  // Guest wedding website (vanity)
  const isWeddingSite = /^\/[a-z0-9-]+$/i.test(pathname) && !isKnownAppRoute && pathname !== '/';

  // Preview mode
  const isPreviewMode = searchParams?.get('preview') === 'true' && (isGuestRoute || isGuestGiftPage || isWeddingSite);

  const isGiftEditRoute = (
    /^\/g\//.test(pathname) && /\/edit$/.test(pathname)
  ) || (
    /^\/gifts\//.test(pathname) && /\/edit$/.test(pathname)
  ) || (
    /^\/cadeau\//.test(pathname) && /\/bewerken$/.test(pathname)
  );

  const hideChrome = routesWithoutChrome.some(route => pathname.startsWith(route)) || isGiftEditRoute;
  const hideFooter = routesWithoutFooter.some(route => pathname.startsWith(route));

  const isGuestRegistry = isGuestRoute || isGuestGiftPage || isWeddingSite;

  return {
    isGuestRegistry,
    isPreviewMode,
    shouldShowNavigation: !isGuestRegistry && !isGuestGiftPage && pathname !== '/' && !hideChrome,
    // Treat guest gift page like guest registry for footer handling
    shouldShowGuestFooter: isGuestRegistry || isGuestGiftPage,
    shouldShowFooter: !hideChrome && !isGuestRegistry && !isGuestGiftPage && !hideFooter,
    shouldShowPreviewBanner: isPreviewMode,
  };
}
