'use client';

import { usePathname } from 'next/navigation';
import { Header } from './header';

export function HeaderWrapper() {
  const pathname = usePathname();

  // Pages that should show the new navbar instead of the old header
  const authenticatedPages = ['/dashboard', '/mijn-cadeaulijst', '/gifts', '/account', '/help', '/admin', '/website'];

  const shouldHideOldHeader = authenticatedPages.some(page => pathname.startsWith(page));

  // Do not render header on homepage
  if (pathname === '/') return null;

  // Don't render the old header on authenticated pages
  if (shouldHideOldHeader) {
    return null;
  }

  return <Header />;
}
