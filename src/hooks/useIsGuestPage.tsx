'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

export function useIsGuestPage() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isGuestPage, setIsGuestPage] = useState(false);

  useEffect(() => {
    // Check if we're on a guest-facing page
    const isPublicRegistryById = pathname.startsWith('/cadeaulijst/');
    const isPublicRegistryBySlug = /^\/[a-z0-9-]+\/cadeaulijst(?:\/.*)?$/i.test(pathname);

    // Check if we're on a dynamic slug route (like /joost)
    // Dynamic slug routes are single-level paths that don't match known app routes
    const knownRoutes = [
      '/auth', '/help', '/hulp', '/account', '/browse', '/aanmelden', '/onboarding', '/dashboard',
      '/mijn-cadeaulijst', '/gifts', '/cadeaulijst', '/website',
      // Marketing/product pages (should show global footer)
      '/faq', '/prijzen', '/ons-verhaal', '/hoe-werkt-het',
      // Legal pages
      '/algemene-voorwaarden', '/privacybeleid', '/cookiebeleid', '/disclaimer'
    ];
    const pathParts = pathname.split('/').filter(Boolean);
    const isDynamicSlug = pathParts.length === 1 &&
                          !knownRoutes.some(route => pathname.startsWith(route)) &&
                          pathname !== '/'; // Exclude homepage

    // Check if we're in preview mode (only for guest pages with preview param)
    const isPreviewMode = searchParams?.get('preview') === 'true';

    const isWeddingSite = /^\/[a-z0-9-]+$/i.test(pathname) &&
      !knownRoutes.some(route => pathname.startsWith(route)) &&
      pathname !== '/';
    const shouldShowGuestFooter = isPublicRegistryById || isPublicRegistryBySlug || isDynamicSlug || isWeddingSite || isPreviewMode;
    setIsGuestPage(shouldShowGuestFooter);
  }, [pathname, searchParams]);

  return isGuestPage;
}
