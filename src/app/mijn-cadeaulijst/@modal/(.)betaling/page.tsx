"use client";

import { useEffect, useState } from 'react';
import ModalOverlay from '@/components/overlay/ModalOverlay';
import ActivationCardLoader from '@/components/activation/ActivationCardLoader';
import { usePathname, useRouter } from 'next/navigation';

export default function BetalingOverlay() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(true);
  const close = () => {
    // Hide overlay immediately, then navigate to clear the slot
    setOpen(false);
    router.replace('/mijn-cadeaulijst');
  };
  // Re-open overlay state when navigating back to the overlay route
  useEffect(() => {
    if (pathname && pathname.endsWith('/mijn-cadeaulijst/betaling')) {
      setOpen(true);
    }
  }, [pathname]);
  if (!open) return null;
  return (
    <ModalOverlay onClose={close}>
      <ActivationCardLoader onClose={close} />
    </ModalOverlay>
  );
}
