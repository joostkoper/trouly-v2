'use client';

import { useEffect } from 'react';
import { createSupabaseClient } from '@/lib/supabase';

/**
 * Listens for same-origin broadcast/storage events to sync auth/session state
 * across tabs. When a verification event is seen, refresh the session so
 * user_metadata (e.g., trouly_email_verified) is up to date in open tabs.
 */
export function SessionSync() {
  useEffect(() => {
    const supabase = createSupabaseClient();

    const channel = new BroadcastChannel('trouly:user-events');
    const onMessage = async (ev: MessageEvent) => {
      const msg = ev.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'user_verified') {
        try {
          await supabase.auth.refreshSession();
          await supabase.auth.getUser();
        } catch {}
      }
    };
    channel.addEventListener('message', onMessage);

    const onStorage = async (e: StorageEvent) => {
      if (e.key !== 'trouly:user-events') return;
      try {
        const payload = e.newValue ? JSON.parse(e.newValue) : null;
        if (payload && payload.type === 'user_verified') {
          await supabase.auth.refreshSession();
          await supabase.auth.getUser();
        }
      } catch {}
    };
    window.addEventListener('storage', onStorage);

    // Proactively refresh claims if verification flag is false
    let canceled = false;
    const ensureFreshClaims = async () => {
      try {
        const { data } = await supabase.auth.getUser();
        const user = data.user;
        const verified = Boolean(user?.user_metadata?.trouly_email_verified === true);
        if (!verified && user) {
          await supabase.auth.refreshSession();
          await supabase.auth.getUser();
        }
      } catch {}
    };
    ensureFreshClaims();

    const onFocus = () => { ensureFreshClaims(); };
    window.addEventListener('focus', onFocus);

    return () => {
      try { channel.removeEventListener('message', onMessage); } catch {}
      try { channel.close(); } catch {}
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
      canceled = true;
    };
  }, []);

  return null;
}
