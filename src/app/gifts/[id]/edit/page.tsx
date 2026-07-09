'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
// Using canonical table name directly
import { GiftEditForm } from '@/components/gifts/gift-edit-form';
import { slugify } from '@/lib/utils';
import { generateShortId } from '@/lib/ids';
import { GiftLivePreview } from '@/components/gifts/gift-live-preview';
import type { Gift } from '@/types';

export default function EditGiftPage() {
  const [gift, setGift] = useState<Gift | null>(null);
  const [coupleId, setCoupleId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [previewData, setPreviewData] = useState<Partial<Gift>>({});
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const paramId = params?.id as string | undefined;
  const supabase = createSupabaseClient();

  useEffect(() => {
    const loadGiftAndCouple = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          router.push('/auth');
          return;
        }

        const { data: coupleData, error: coupleError } = await supabase
          .from('registries')
          .select('id, registry_members!inner(user_id, role)')
          .eq('registry_members.user_id', user.id)
          .in('registry_members.role', ['owner','editor'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (coupleError || !coupleData) {
          router.push('/onboarding');
          return;
        }

        setCoupleId(coupleData.id);

        const { data: giftData, error: giftError } = await supabase
          .from('gifts')
          .select('*')
          .eq('id', paramId)
          .eq('registry_id', coupleData.id)
          .single();

        if (giftError || !giftData) {
          router.push('/mijn-cadeaulijst');
          return;
        }

        // If gift has a short_id, or we can generate one, redirect to pretty URL
        let sid = giftData.short_id as string | undefined;
        const title = giftData.title || 'cadeau';
        const slug = slugify(title);
        if (!sid) {
          try {
            const newSid = generateShortId();
            const { error: upErr } = await supabase.from('gifts').update({ short_id: newSid }).eq('id', giftData.id);
            if (!upErr) sid = newSid;
          } catch {}
        }
        if (sid) {
          router.replace(`/cadeau/${sid}/${slug}/bewerken`);
          return;
        }

        setGift(giftData);
        setPreviewData(giftData);
      } catch (error) {
        console.error('Error loading gift:', error);
        router.push('/mijn-cadeaulijst');
      } finally {
        setLoading(false);
      }
    };

    if (paramId) {
      loadGiftAndCouple();
    }
     
  }, [paramId, router, supabase]);

  const handleFormChange = useCallback((data: Partial<{ title: string; category: string; store_url: string; image_url: string; description?: string; price?: number | null; location?: string }>) => {
    const cleanedData = {
      ...data,
      price: data.price === null ? undefined : data.price
    };
    setPreviewData(prev => ({ ...prev, ...cleanedData }));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]"></div>
      </div>
    );
  }

  if (!gift || !coupleId) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="min-h-screen flex flex-col lg:flex-row">
        {/* Preview left (fixed, no scroll) */}
        <div className="w-full lg:flex-1 bg-gradient-to-b from-white to-gray-50 order-2 lg:order-1 lg:sticky lg:top-0 lg:h-screen overflow-hidden">
          <div className="max-w-4xl mx-auto p-4">
            <div className="rounded-2xl border border-gray-200 bg-white/90 shadow-sm">
              <GiftLivePreview previewData={previewData} embedded />
            </div>
          </div>
        </div>

        {/* Form right (scrollable panel) */}
        <div className="w-full lg:w-[450px] bg-white border-l border-gray-100 order-1 lg:order-2 lg:h-screen overflow-y-auto">
          <GiftEditForm
            gift={gift}
            coupleId={coupleId}
            onFormChange={handleFormChange}
          />
        </div>
      </div>
    </div>
  );
}
