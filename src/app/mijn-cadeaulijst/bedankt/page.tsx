"use client";

import { useEffect, useState, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Check } from 'lucide-react';
import { createSupabaseClient } from '@/lib/supabase';
import { BackdropSelectorModal } from '@/components/dashboard/backdrop-selector-modal';
import { FocusCropModal } from '@/components/ui/focus-crop-modal';
import { Toast } from '@/components/ui/toast';
import { useToast } from '@/hooks/useToast';

export default function ThankYouComposePage() {
  const supabase = useMemo(() => createSupabaseClient(), []);
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast, showToast, hideToast } = useToast();
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [registryId, setRegistryId] = useState<string | null>(null);
  const [initialTitle, setInitialTitle] = useState<string>('Bedankt voor je bijdrage!');
  const DEFAULT_THANKS = 'Een gebaar dat veel betekent.\nDankzij deze bijdrage wordt iets moois mogelijk gemaakt, iets dat voor altijd deel blijft van ons verhaal.';
  const [initialBody, setInitialBody] = useState<string>(DEFAULT_THANKS);
  const [initialImageUrl, setInitialImageUrl] = useState<string>('');
  const [p1Name, setP1Name] = useState<string>('');
  const [p2Name, setP2Name] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [isFocusModalOpen, setIsFocusModalOpen] = useState(false);
  const previewBoxRef = useRef<HTMLDivElement | null>(null);
  const [targetAspect, setTargetAspect] = useState<number>(16/9);
  const [focalX, setFocalX] = useState<number>(0.5);
  const [focalY, setFocalY] = useState<number>(0.5);
  const [initialFocalX, setInitialFocalX] = useState<number>(0.5);
  const [initialFocalY, setInitialFocalY] = useState<number>(0.5);

  // Template state
  const [title, setTitle] = useState('Bedankt voor je bijdrage!');
  const [body, setBody] = useState(DEFAULT_THANKS);

  useEffect(() => {
    const load = async () => {
      setError(null);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setError('Niet ingelogd'); return; }
      const { data: reg, error: regErr } = await supabase
        .from('registries')
        .select('id, registry_members!inner(user_id, role)')
        .eq('registry_members.user_id', user.id)
        .in('registry_members.role', ['owner','editor'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (regErr || !reg) { setError('Geen lijst gevonden'); return; }
      setRegistryId(reg.id);

      // Try to load optional thank-you template fields if present; ignore if columns are missing
      type Tmpl = {
        thankyou_title?: string | null;
        thankyou_message?: string | null;
        thankyou_image_url?: string | null;
        thankyou_image_focal_x?: number | null;
        thankyou_image_focal_y?: number | null;
        thankyou_updated_at?: string | null;
        partner1_name?: string | null;
        partner2_name?: string | null;
        service_fee_mode?: 'guest_pays' | 'owner_pays' | null;
      };
      const { data: tmpl, error: tmplErr } = await supabase
        .from('registries')
        .select('thankyou_title, thankyou_message, thankyou_apply_to_all, thankyou_image_url, thankyou_image_focal_x, thankyou_image_focal_y, thankyou_updated_at, partner1_name, partner2_name, service_fee_mode')
        .eq('id', reg.id)
        .maybeSingle();
      if (!tmplErr && tmpl) {
        if (tmpl.thankyou_title) setTitle(tmpl.thankyou_title);
        if (tmpl.thankyou_message) setBody(tmpl.thankyou_message);
        if (tmpl.thankyou_image_url) setImageUrl(tmpl.thankyou_image_url);
        if (typeof tmpl.thankyou_image_focal_x === 'number') setFocalX(tmpl.thankyou_image_focal_x);
        if (typeof tmpl.thankyou_image_focal_y === 'number') setFocalY(tmpl.thankyou_image_focal_y);
        // Names and fee mode for preview/signature
        setP1Name(tmpl.partner1_name || '');
        setP2Name(tmpl.partner2_name || '');
        // Snapshot initial values for dirty tracking
        setInitialTitle(tmpl.thankyou_title || 'Bedankt voor je bijdrage!');
        setInitialBody(tmpl.thankyou_message || DEFAULT_THANKS);
        setInitialImageUrl(tmpl.thankyou_image_url || '');
        setInitialFocalX(typeof tmpl.thankyou_image_focal_x === 'number' ? tmpl.thankyou_image_focal_x : 0.5);
        setInitialFocalY(typeof tmpl.thankyou_image_focal_y === 'number' ? tmpl.thankyou_image_focal_y : 0.5);
        // If never touched before, mark as reviewed to satisfy checklist when visiting
        if (!tmpl.thankyou_updated_at) {
          try {
            await supabase.from('registries').update({ thankyou_updated_at: new Date().toISOString() }).eq('id', reg.id);
          } catch {}
        }
      }
    };
    load();
  }, [supabase]);

  // Track preview aspect ratio to guide crop selector box
  useEffect(() => {
    if (!previewBoxRef.current) return;
    const el = previewBoxRef.current;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setTargetAspect(r.width / r.height);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => { try { ro.disconnect(); } catch {} };
  }, [previewBoxRef]);

  const saveTemplate = async () => {
    if (!registryId) return;
    setSaving(true); setError(null);
    try {
      // Base update (safe across schema versions)
      const baseUpdate: Record<string, import('@/types').Json> = {
        thankyou_title: title.trim(),
        thankyou_message: body.trim(),
        thankyou_image_url: imageUrl || null,
        thankyou_updated_at: new Date().toISOString(),
      };
      const { error: baseErr } = await supabase
        .from('registries')
        .update(baseUpdate)
        .eq('id', registryId);
      if (baseErr) throw baseErr;

      // Attempt focal update separately; ignore if columns missing
      const fx = typeof focalX === 'number' ? Math.max(0, Math.min(1, focalX)) : 0.5;
      const fy = typeof focalY === 'number' ? Math.max(0, Math.min(1, focalY)) : 0.5;
      const { error: focalErr } = await supabase
        .from('registries')
        .update({ thankyou_image_focal_x: fx, thankyou_image_focal_y: fy })
        .eq('id', registryId);
      // If the focal columns don't exist yet, proceed without failing the save
      if (focalErr && !String(focalErr.message || '').includes('thankyou_image_focal_')) {
        // unrelated error: surface to the user
        throw focalErr;
      }

      // Update local snapshots on successful base update (and focal when available)
      setInitialTitle(title.trim());
      setInitialBody(body.trim());
      setInitialImageUrl(imageUrl || '');
      setInitialFocalX(fx);
      setInitialFocalY(fy);
      // Stay on this screen after saving (do not navigate away)
      showToast('Instellingen opgeslagen');
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 1600);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Opslaan mislukt';
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const isDirty = (title.trim() !== (initialTitle || '').trim()) ||
    (body.trim() !== (initialBody || '').trim()) ||
    ((imageUrl || '') !== (initialImageUrl || '')) ||
    (Math.abs(focalX - (initialFocalX ?? 0.5)) > 0.0001) ||
    (Math.abs(focalY - (initialFocalY ?? 0.5)) > 0.0001);


  return (
    <div className="min-h-screen bg-gray-50">
      <div className="min-h-screen flex flex-col lg:flex-row">
        {/* Preview left (fixed, no scroll) */}
        <div className="w-full lg:flex-1 bg-gradient-to-b from-white to-gray-50 order-2 lg:order-1 lg:sticky lg:top-0 lg:h-screen overflow-hidden">
          <div className="max-w-4xl mx-auto p-4 lg:min-h-screen lg:flex lg:items-start lg:pt-[25vh]">
            <div className="w-full max-w-xl mx-auto">
              <div className="rounded-2xl border border-gray-200 bg-white/90 shadow-sm overflow-hidden min-h-[60vh]">
                {imageUrl ? (
                  <div ref={previewBoxRef} className="relative w-full h-56 md:h-64 overflow-hidden">
                    { }
                    <img
                      src={imageUrl}
                      alt="Bedankje"
                      className="absolute inset-0 w-full h-full object-cover select-none"
                      style={{ objectPosition: `${(focalX * 100).toFixed(2)}% ${(focalY * 100).toFixed(2)}%` }}
                      draggable={false}
                    />
                  </div>
                ) : null}
                <div className="bg-gradient-to-br from-rose-50 via-white to-white px-8 py-10">
                  <h2 className="text-3xl font-bold text-gray-900 mb-4">{title || 'Voorbeeldtitel'}</h2>
                  <div className="prose prose-sm max-w-none text-gray-800">
                    <p>{body || 'Voorbeeldbericht'}</p>
                  </div>
                  {(p1Name || p2Name) && (
                    <p className="mt-2 text-gray-700">— {[p1Name, p2Name].filter(Boolean).join(' & ')}</p>
                  )}
                  <div className="border-t border-gray-200 my-4" />
                  <p className="mt-4 text-sm text-gray-700">De betaling is ontvangen en bevestigd. Het stel ontvangt direct bericht, en een bevestiging wordt per e-mail verzonden.</p>
                </div>
              {/* Contribution summary preview with skeleton bars */}
              <div className="px-8">
                <div className="border-t border-gray-200" />
              </div>
              <div className="px-8 py-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-gray-900">Bijdrage-overzicht</h3>
                  <span className="text-[11px] font-medium text-gray-600 bg-gray-100 rounded-full px-2 py-0.5">Niet bewerkbaar</span>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-6">
                    <div className="text-xs font-medium text-gray-600">Betaalmethode</div>
                    <div className="flex-1 max-w-[200px]">
                      <div className="h-3 w-24 bg-gray-200 rounded animate-pulse" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-6">
                    <div className="text-xs font-medium text-gray-600">Kaartgegevens</div>
                    <div className="flex-1 max-w-[200px]">
                      <div className="h-3 w-16 bg-gray-200 rounded animate-pulse" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-6">
                    <div className="text-xs font-medium text-gray-600">Bijdrage</div>
                    <div className="flex-1 max-w-[200px]">
                      <div className="h-3 w-28 bg-gray-200 rounded animate-pulse" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-6">
                    <div className="text-xs font-medium text-gray-600">Totaal</div>
                    <div className="flex-1 max-w-[200px]">
                      <div className="h-3 w-28 bg-gray-200 rounded animate-pulse" />
                    </div>
                  </div>
                </div>
              </div>
              </div>
            </div>
            </div>
          </div>

        {/* Right panel (scrollable) */}
        <div className="w-full lg:w-[450px] bg-white border-l border-gray-100 order-1 lg:order-2 lg:h-screen overflow-y-auto overflow-x-hidden">
          <div className="h-full flex flex-col py-8 px-6">
            {/* Top back button and header */}
            <div className="mb-8">
              <button
                type="button"
                onClick={() => router.push('/mijn-cadeaulijst')}
                className="flex items-center space-x-2 text-gray-700 hover:text-gray-900 mb-6 -ml-2"
              >
                <ArrowLeft className="h-5 w-5" />
                <span>Terug</span>
              </button>

              <div className="w-full">
                <h1 className="text-xl font-semibold text-gray-900 mb-2">Bedankje schrijven</h1>
                <p className="text-sm text-gray-600">Deze persoonlijke boodschap en optionele foto worden na een geslaagde bijdrage getoond aan iedere gast.</p>
                {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
              </div>
            </div>

            {/* Fill-in fields directly below header */}
            <div className="flex-1 w-full">
              <div className="space-y-4 mb-8">
                <div>
                  <label className="text-sm font-medium text-gray-700">Titel</label>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-[#5E3C44] focus:ring-[#5E3C44]" placeholder="Bijv. Bedankt voor je bijdrage!" />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Bericht</label>
                  <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-[#5E3C44] focus:ring-[#5E3C44]" placeholder="Schrijf jullie bedankje… Bijv. Lieve familie en vrienden, bedankt voor jullie bijdrage." />
                </div>

                {/* Optional image */}
                <div>
                  <label className="text-sm font-medium text-gray-700">Afbeelding (optioneel)</label>
                  <div className="mt-2 flex items-center gap-3">
                    {imageUrl ? (
                       
                      <img src={imageUrl} alt="Voorbeeld" className="h-16 w-24 object-cover rounded border border-gray-200" />
                    ) : (
                      <div className="h-16 w-24 rounded border border-dashed border-gray-300 flex items-center justify-center text-xs text-gray-500">Geen</div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => setIsImageModalOpen(true)} disabled={!registryId} className="rounded-full border border-gray-300 bg-white px-3 py-1.5 text-xs md:text-sm font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed">Kies afbeelding</button>
                      {imageUrl && (
                        <button type="button" onClick={() => setIsFocusModalOpen(true)} className="rounded-full border border-gray-300 bg-white px-3 py-1.5 text-xs md:text-sm font-semibold text-gray-800 hover:bg-gray-50">Kies uitsnede</button>
                      )}
                      {imageUrl && (
                        <button type="button" onClick={() => setImageUrl('')} className="rounded-full border border-gray-300 bg-white px-3 py-1.5 text-xs md:text-sm font-semibold text-gray-800 hover:bg-gray-50">Verwijderen</button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Niet verplicht. Wordt getoond boven jullie boodschap. Een eigen foto maakt het extra persoonlijk.</p>
                </div>

                {/* Spacer to avoid content hiding behind sticky footer */}
                <div className="h-24" />
              </div>

              {/* Removed open-bijdragen selection UI as requested */}
            </div>
          </div>
          {/* Sticky footer save bar */}
          <div className="sticky bottom-0 inset-x-0 bg-white border-t border-gray-200 px-4 py-2.5">
            <button
              onClick={saveTemplate}
              disabled={saving || !isDirty}
              aria-busy={saving}
              className={`w-full rounded-full px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 disabled:cursor-not-allowed transition ${
                saving || !isDirty ? 'bg-[#5E3C44]' : 'bg-[#5E3C44] hover:bg-[#4A2D35]'
              } ${saving ? 'cursor-wait' : ''}`}
            >
              {saving ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Opslaan…
                </span>
              ) : saveSuccess ? (
                <span className="inline-flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-500" />
                  Opgeslagen
                </span>
              ) : (
                'Opslaan'
              )}
            </button>
          </div>
        </div>
      </div>
      <Toast message={toast.message} isVisible={toast.isVisible} onClose={hideToast} />
      {/* Image picker */}
      <BackdropSelectorModal
        isOpen={isImageModalOpen}
        onClose={() => setIsImageModalOpen(false)}
        coupleId={registryId || ''}
        skipPersistence
        onImageSelected={(url) => { setImageUrl(url); setIsFocusModalOpen(true); }}
      />
      {/* Focus / crop selector */}
      <FocusCropModal
        isOpen={isFocusModalOpen}
        imageUrl={imageUrl}
        initialFocalX={focalX}
        initialFocalY={focalY}
        targetAspect={targetAspect}
        onClose={() => setIsFocusModalOpen(false)}
        onSave={(x, y) => { setFocalX(x); setFocalY(y); setIsFocusModalOpen(false); }}
      />
    </div>
  );
}
