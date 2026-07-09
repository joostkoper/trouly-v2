"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
import type { Couple } from '@/types';
import { Toast } from '@/components/ui/toast';
import { useToast } from '@/hooks/useToast';
import { Loader2, Check } from 'lucide-react';
 

export default function ServicekostenPage() {
  const supabase = createSupabaseClient();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [mode, setMode] = useState<'guest_pays' | 'owner_pays'>('guest_pays');
  const [originalMode, setOriginalMode] = useState<'guest_pays' | 'owner_pays'>('guest_pays');
  const { toast, showToast, hideToast } = useToast();
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth'); return; }

      const { data: reg, error } = await supabase
        .from('registries')
        .select('*, registry_members!inner(user_id, role)')
        .eq('registry_members.user_id', user.id)
        .in('registry_members.role', ['owner','editor'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error || !reg) { router.push('/onboarding'); return; }
      const r = reg as Couple;
      setCouple(r);
      const rawMode = r.service_fee_mode as 'guest_pays' | 'owner_pays' | null | undefined;
      const normalizedMode: 'guest_pays' | 'owner_pays' = rawMode === 'owner_pays' ? 'owner_pays' : 'guest_pays';
      setMode(normalizedMode);
      setOriginalMode(normalizedMode);
      if (!rawMode) {
        try {
          await supabase
            .from('registries')
            .update({ service_fee_mode: 'guest_pays', service_fee_percent: 3.5 })
            .eq('id', r.id);
        } catch {}
      }
      // percent no longer configurable here

      setLoading(false);
    };
    init();
  }, [router, supabase]);

  const saveSettings = async () => {
    if (!couple) return;
    setSaving(true);
    const { error } = await supabase
      .from('registries')
      .update({ service_fee_mode: mode, service_fee_percent: 3.5 })
      .eq('id', couple.id);
    setSaving(false);
    if (!error) {
      // Refetch couple to update state
      const { data: r } = await supabase.from('registries').select('*').eq('id', couple.id).single<Couple>();
      if (r) setCouple(r);
      showToast('Instellingen opgeslagen');
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 1600);
      setOriginalMode(mode);
    } else {
      showToast('Opslaan mislukt. Probeer opnieuw.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <header>
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900">Servicekosten instellen</h1>
            <p className="mt-3 text-base md:text-lg text-gray-700 leading-relaxed">
              Elk cadeau wordt veilig verwerkt via Stripe. Trouly rekent servicekosten van 3,5% om betalingen veilig te verwerken en Stripe-kosten te dekken. Jullie bepalen wie deze kosten betaalt.
            </p>
          </header>

            <div className="mt-8">
              <p className="text-sm font-semibold uppercase tracking-wide text-gray-500">Belangrijkste keuze</p>
              <h2 className="mt-1 text-xl md:text-2xl font-semibold text-gray-900">Wie betaalt de kosten?</h2>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  aria-pressed={mode === 'guest_pays'}
                  onClick={() => setMode('guest_pays')}
                  className={`relative text-left rounded-2xl border p-5 md:p-6 transition shadow-sm focus:outline-none focus:ring-2 focus:ring-[#5E3C44] ${
                    mode === 'guest_pays'
                      ? 'border-[#5E3C44] bg-[#5E3C44]/5'
                      : 'border-gray-200 bg-white hover:shadow-md'
                  }`}
                >
                  {mode === 'guest_pays' && (
                    <span className="absolute right-4 top-4 inline-flex items-center gap-2 rounded-full bg-[#5E3C44] px-2.5 py-1 text-xs font-semibold text-white">
                      Geselecteerd
                    </span>
                  )}
                  <h3 className="text-lg font-semibold text-gray-900">Gasten betalen</h3>
                  <p className="mt-1 text-sm text-gray-600">De gast betaalt de vergoeding bovenop zijn bijdrage. Jullie ontvangen het volledige bedrag.</p>
                </button>

                <button
                  type="button"
                  aria-pressed={mode === 'owner_pays'}
                  onClick={() => setMode('owner_pays')}
                  className={`relative text-left rounded-2xl border p-5 md:p-6 transition shadow-sm focus:outline-none focus:ring-2 focus:ring-[#5E3C44] ${
                    mode === 'owner_pays'
                      ? 'border-[#5E3C44] bg-[#5E3C44]/5'
                      : 'border-gray-200 bg-white hover:shadow-md'
                  }`}
                >
                  {mode === 'owner_pays' && (
                    <span className="absolute right-4 top-4 inline-flex items-center gap-2 rounded-full bg-[#5E3C44] px-2.5 py-1 text-xs font-semibold text-white">
                      Geselecteerd
                    </span>
                  )}
                  <h3 className="text-lg font-semibold text-gray-900">Jullie betalen</h3>
                  <p className="mt-1 text-sm text-gray-600">De servicekosten worden ingehouden van het ontvangen bedrag. De gast betaalt exact wat hij wil geven.</p>
                </button>
              </div>
            </div>

            <div className="mt-8 rounded-2xl border border-gray-200 bg-gray-50 p-5 md:p-6">
              <h3 className="text-base font-semibold text-gray-900">Wat betekent dit in de praktijk?</h3>
              {mode === 'guest_pays' && (
                <p className="mt-2 text-sm text-gray-700">
                  Voorbeeld: de gast kiest <strong>€100</strong>. De servicekost van 3,5% wordt toegevoegd, dus hij betaalt <strong>€103,50</strong>. Jullie ontvangen precies <strong>€100</strong>.
                </p>
              )}
              {mode === 'owner_pays' && (
                <p className="mt-2 text-sm text-gray-700">
                  Voorbeeld: de gast betaalt <strong>€100</strong>. Trouly houdt <strong>€3,50</strong> servicekost in en jullie ontvangen <strong>€96,50</strong>.
                </p>
              )}
            </div>

            <div className="mt-8 flex items-center justify-end gap-4">
              <button
                onClick={saveSettings}
                disabled={saving || mode === originalMode}
                aria-busy={saving}
                className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#5E3C44] px-6 py-3 text-sm font-semibold text-white transition ${
                  saving || mode === originalMode ? 'opacity-60 cursor-not-allowed' : 'hover:bg-[#4A2D35]'
                } ${saving ? 'cursor-wait' : ''}`}
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Opslaan…
                  </>
                ) : saveSuccess ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-500" />
                    Opgeslagen
                  </>
                ) : (
                  'Instellingen opslaan'
                )}
              </button>
            </div>
        </section>
        <Toast message={toast.message} isVisible={toast.isVisible} onClose={hideToast} />
      </div>
    </div>
  );
}
