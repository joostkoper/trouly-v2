"use client";

import { useEffect } from 'react';

declare global {
  interface Window { __bodyScrollLocks?: number }
}

export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const w = window as Window;
    const inc = () => { w.__bodyScrollLocks = (w.__bodyScrollLocks || 0) + 1; };
    const dec = () => { w.__bodyScrollLocks = Math.max((w.__bodyScrollLocks || 1) - 1, 0); };

    if (locked) {
      inc();
      document.body.style.overflow = 'hidden';
    }
    return () => {
      if (locked) {
        dec();
        if (!w.__bodyScrollLocks) {
          document.body.style.overflow = '';
        }
      }
    };
  }, [locked]);
}
