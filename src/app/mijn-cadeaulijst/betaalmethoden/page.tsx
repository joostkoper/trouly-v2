"use client";

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

// Standalone route shim: always redirect into overlay flow so the dashboard background is visible
export default function BetaalmethodenStandalone() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    try {
      const params = new URLSearchParams(searchParams ?? undefined);
      // Ensure overlay param is present so the base page opens the modal
      params.set('overlay', 'betaalmethoden');
      const qs = params.toString();
      router.replace(`/mijn-cadeaulijst${qs ? `?${qs}` : ''}`, { scroll: false });
    } catch {
      router.replace('/mijn-cadeaulijst?overlay=betaalmethoden', { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
