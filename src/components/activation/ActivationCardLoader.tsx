"use client";

import { useEffect, useMemo, useState } from 'react';
import { createSupabaseClient } from '@/lib/supabase';
import type { Couple } from '@/types';
import RegistryActivation from '@/components/RegistryActivation';

export default function ActivationCardLoader({ onClose }: { onClose?: () => void }) {
  const supabase = useMemo(() => createSupabaseClient(), []);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let canceled = false;
    const load = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        setOwnerEmail(user.email ?? null);
        const { data: coupleData } = await supabase
          .from('registries')
          .select('*, registry_members!inner(user_id, role)')
          .eq('registry_members.user_id', user.id)
          .in('registry_members.role', ['owner', 'editor'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle<Couple & { registry_members: Array<{ user_id: string; role: string }> }>();
        if (!canceled) setCouple(coupleData ?? null);
      } finally {
        if (!canceled) setLoading(false);
      }
    };
    void load();
    return () => { canceled = true; };
  }, [supabase]);

  return (
    <div className="w-full max-w-3xl">
      {loading ? (
        <div className="flex items-center justify-center py-24">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]" />
        </div>
      ) : couple ? (
        <RegistryActivation
          registry={{ id: couple.id, ownerEmail, is_public: couple.is_public ?? null }}
          onClose={onClose || (() => { try { history.back(); } catch {} })}
        />
      ) : (
        <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
          <p className="text-neutral-700">Geen lijst gevonden.</p>
          {onClose && (
            <button onClick={onClose} className="mt-4 inline-flex items-center rounded-xl bg-[#6E4B3A] hover:bg-[#5a3e2e] text-white px-5 py-2.5 font-medium">Terug</button>
          )}
        </div>
      )}
    </div>
  );
}
