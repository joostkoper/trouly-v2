"use client";

import { useEffect, useState } from 'react';
import ModalOverlay from '@/components/overlay/ModalOverlay';
import PaymentMethodsCard from '@/components/payments/PaymentMethodsCard';
import { usePathname, useRouter } from 'next/navigation';

export default function BetaalmethodenOverlay() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(true);
  const close = () => {
    setOpen(false);
    router.replace('/mijn-cadeaulijst');
  };
  useEffect(() => {
    if (pathname && pathname.endsWith('/mijn-cadeaulijst/betaalmethoden')) {
      setOpen(true);
    }
  }, [pathname]);
  if (!open) return null;
  return (
    <ModalOverlay onClose={close}>
      <PaymentMethodsCard onClose={close} />
    </ModalOverlay>
  );
}
