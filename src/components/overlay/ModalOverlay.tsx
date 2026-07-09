"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';

export default function ModalOverlay({ children, onClose }: { children: React.ReactNode; onClose?: () => void }) {
  const cleanupRef = useRef<null | (() => void)>(null);
  const [closed, setClosed] = useState(false);
  // Disable background scroll; minimize floating setup guide; ESC to close
  useEffect(() => {
    const { body } = document;
    // Preserve scroll position while locking the background
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const prev = {
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
      left: body.style.left,
      right: body.style.right,
    } as const;
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.width = '100%';
    body.style.left = '0';
    body.style.right = '0';
    try { localStorage.setItem('setupGuideState', JSON.stringify({ open: false })); } catch {}
    const cleanup = () => {
      const top = body.style.top;
      body.style.overflow = prev.overflow;
      body.style.position = prev.position;
      body.style.top = prev.top;
      body.style.width = prev.width;
      body.style.left = prev.left;
      body.style.right = prev.right;
      const y = top ? parseInt(top, 10) : 0;
      if (!Number.isNaN(y)) {
        window.scrollTo(0, -y);
      }
    };
    cleanupRef.current = cleanup;
    return () => {
      cleanup();
    };
  }, []);

  const handleClose = useCallback(() => {
    // Immediately tear down overlay visuals and body lock
    try { cleanupRef.current?.(); } catch {}
    setClosed(true);
    if (typeof onClose === 'function') {
      try { onClose(); return; } catch {}
    }
    try { history.back(); } catch {}
  }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') handleClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleClose]);

  if (closed) return null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={handleClose} />
      <div className="relative h-full w-full flex items-center justify-center p-4">
        {children}
      </div>
    </div>
  );
}
