'use client';

import { usePathname } from 'next/navigation';
import { Navbar } from './navbar';

interface AuthenticatedLayoutProps {
  children: React.ReactNode;
}

export function AuthenticatedLayout({ children }: AuthenticatedLayoutProps) {
  const pathname = usePathname();

  // Pages that should show the navbar (logged-in pages)
  const authenticatedPages = ['/dashboard', '/mijn-cadeaulijst', '/gifts', '/account', '/help', '/admin', '/website'];

  const shouldShowNavbar = authenticatedPages.some(page => pathname.startsWith(page));

  // No artificial padding needed since navbar is now static
  const topPadding = shouldShowNavbar ? 'pt-0' : '';

  return (
    <>
      {shouldShowNavbar && <Navbar />}
      <div className={topPadding}>
        {children}
      </div>
    </>
  );
}
