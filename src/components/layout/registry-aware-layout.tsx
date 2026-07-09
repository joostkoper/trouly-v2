'use client';

import { Suspense } from 'react';
import { HeaderWrapper } from '@/components/layout/header-wrapper';
import { ConditionalFooter } from '@/components/layout/conditional-footer';
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout';
import { useRegistryRoute } from '@/hooks/useRegistryRoute';
import { CookieConsent } from '@/components/cookies/cookie-consent';

interface RegistryAwareLayoutProps {
  children: React.ReactNode;
}

function RegistryLayoutContent({ children }: RegistryAwareLayoutProps) {
  const { shouldShowNavigation, shouldShowGuestFooter, shouldShowFooter } = useRegistryRoute();

  return (
    <>
      {/* Navigation - only show for non-guest registry routes */}
      {shouldShowNavigation && <HeaderWrapper />}

      {/* Main content wrapper */}
      {shouldShowNavigation ? (
        // Normal app layout for dashboard/auth pages
        <AuthenticatedLayout>
          <main className="flex-1 overflow-visible">
            {children}
          </main>
        </AuthenticatedLayout>
      ) : (
        // Guest registry layout - no auth wrapper, full width
        <main className="flex-1 overflow-visible">
          {children}
        </main>
      )}

      {/* Footer - conditional based on route type */}
      {shouldShowGuestFooter ? (
        // We'll handle the guest footer in the individual page components
        // since it needs couple data
        null
      ) : shouldShowFooter ? (
        <ConditionalFooter />
      ) : null}

      {/* Cookie consent banner (site-wide) */}
      <CookieConsent />
    </>
  );
}

function RegistryLayoutFallback() {
  return (
    <>
      {/* Minimal fallback to avoid flicker of wrong navigation */}
      <main className="flex-1 overflow-visible" />
    </>
  );
}

export function RegistryAwareLayout({ children }: RegistryAwareLayoutProps) {
  return (
    <Suspense fallback={<RegistryLayoutFallback />}>
      <RegistryLayoutContent>{children}</RegistryLayoutContent>
    </Suspense>
  );
}
