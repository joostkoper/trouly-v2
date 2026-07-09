'use client';

import { useEffect, useState } from 'react';
import { createSupabaseClient } from '@/lib/supabase';
import type { Gift } from '@/types';

export function useGiftSubscription(registryId: string | null) {
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createSupabaseClient();

  useEffect(() => {
    if (!registryId) {
      setLoading(false);
      return;
    }

    const fetchGifts = async () => {
      try {
        const res = await fetch(`/api/registries/${registryId}/gifts`, { credentials: 'include' });
        const json = (await res.json().catch(() => ({}))) as { gifts?: Gift[]; error?: string };
        if (!res.ok) throw new Error(json.error || 'Gifts laden mislukt');
        setGifts(json.gifts || []);
      } catch (error) {
        console.error('Error fetching gifts:', error);
      } finally {
        setLoading(false);
      }
    };

    // Initial fetch
    fetchGifts();

    // Subscribe to real-time changes
    const channel = supabase
      .channel(`gifts:registry_id=eq.${registryId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'gifts',
          filter: `registry_id=eq.${registryId}`
        },
        () => {
          void fetchGifts();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [registryId, supabase]);

  const addGift = (newGift: Gift) => {
    setGifts(prev => [newGift, ...prev]);
  };

  const updateGift = (updatedGift: Gift) => {
    setGifts(prev =>
      prev.map(gift => (gift.id === updatedGift.id ? updatedGift : gift))
    );
  };

  const removeGift = (giftId: string) => {
    setGifts(prev => prev.filter(gift => gift.id !== giftId));
  };

  return {
    gifts,
    loading,
    addGift,
    updateGift,
    removeGift,
    refetch: () => {
      if (registryId) {
        setLoading(true);
        fetch(`/api/registries/${registryId}/gifts`, { credentials: 'include' })
          .then((res) => res.json())
          .then((json: { gifts?: Gift[] }) => {
            setGifts(json.gifts || []);
          })
          .catch((error) => {
            console.error('Error refetching gifts:', error);
          })
          .finally(() => setLoading(false));
      }
    }
  };
}
