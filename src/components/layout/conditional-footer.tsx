'use client';

import { Suspense } from 'react';
import { useIsGuestPage } from '@/hooks/useIsGuestPage';
import { Footer } from './footer';

function ConditionalFooterContent() {
  const isGuestPage = useIsGuestPage();

  // Don't render global footer on guest/preview pages
  // Those pages will render their own GuestFooter component
  if (isGuestPage) {
    return null;
  }

  return <Footer />;
}

export function ConditionalFooter() {
  return (
    <Suspense fallback={<Footer />}>
      <ConditionalFooterContent />
    </Suspense>
  );
}