"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function BedankjesPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/mijn-cadeaulijst/bedankt');
  }, [router]);

  return null;
}
