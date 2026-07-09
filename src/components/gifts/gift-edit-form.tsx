'use client';

import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { trackEvent } from '@/lib/analytics';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { createSupabaseClient } from '@/lib/supabase';
import { generateShortId } from '@/lib/ids';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Save, ImagePlus, Pencil, Euro, Plus, Minus, EyeOff } from 'lucide-react';
import { formatPrice } from '@/lib/utils';
import type { Gift } from '@/types';
import { BackdropSelectorModal } from '@/components/dashboard/backdrop-selector-modal';

type PaymentType = 'fixed_full' | 'flexible' | 'split' | 'all_or_nothing';

const giftEditSchema = z.object({
  title: z.string().min(1, 'Cadeaunaam is verplicht'),
  description: z.string().optional(),
  price: z.number().optional().nullable(),
  // category removed from edit form
  location: z.string().optional(),
  store_url: z.string().refine(
    (val) => !val || z.string().url().safeParse(val).success,
    { message: 'Ongeldige URL' }
  ),
  // Accept absolute URLs (https://...) and app-relative paths (/cadeau-afbeeldingen/..)
  image_url: z.string().refine(
    (val) => {
      if (!val) return true;
      if (typeof val !== 'string') return false;
      if (val.startsWith('/')) return true; // allow relative paths to local assets
      return z.string().url().safeParse(val).success;
    },
    { message: 'Ongeldige URL' }
  ),
  // Payment options (map empty string to undefined to allow toggling off)
  payment_type: z.preprocess(
    (v) => (v === '' || v === null ? undefined : v),
    z.enum(['fixed_full', 'flexible', 'split', 'all_or_nothing']).optional()
  ),
  max_contribution: z.number().optional().nullable(),
  // Coerce '' or null to undefined for optional numeric fields used by split mode
  portion_count: z.preprocess(
    (v) => (v === '' || v === null ? undefined : typeof v === 'string' ? Number(v) : v),
    z.number().int().min(1, 'Minimaal 1 deel').max(12, 'Maximaal 12 delen').optional().nullable()
  ),
  portion_amount: z.preprocess(
    (v) => (v === '' || v === null ? undefined : typeof v === 'string' ? Number(v) : v),
    z.number().optional().nullable()
  ),
  hide_progress: z.boolean().optional().nullable(),
});

type GiftEditFormData = z.infer<typeof giftEditSchema>;

type GiftUpsertPayload = {
  title: string;
  description: string | null;
  price: number | null;
  location: string | null;
  store_url: string | null;
  image_url: string | null;
  payment_type: PaymentType;
  max_contribution: number | null;
  portion_count: number | null;
  portion_amount: number | null;
  hide_progress: boolean | null;
  updated_at: string;
};

interface GiftEditFormProps {
  gift?: Gift | null;
  coupleId: string;
  onFormChange: (data: Partial<GiftEditFormData>) => void;
  createHeaderTitle?: string; // Optional overrides for create mode header
  createHeaderSubtitle?: string;
}

export function GiftEditForm({ gift, coupleId, onFormChange, createHeaderTitle, createHeaderSubtitle }: GiftEditFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteHasContribs, setDeleteHasContribs] = useState<boolean | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseClient(), []);

  const isEditing = !!gift;

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
    watch,
    setValue,
  } = useForm<GiftEditFormData>({
    resolver: zodResolver(giftEditSchema) as Resolver<GiftEditFormData>,
    defaultValues: {
      title: gift?.title ?? '',
      description: gift?.description ?? '',
      price: gift?.price ?? undefined,
      // category: handled server-side; keep existing value when editing
      location: gift?.location ?? '',
      store_url: gift?.store_url ?? '',
      image_url: gift?.image_url ?? '',
      payment_type: gift?.payment_type ?? 'fixed_full',
      max_contribution: gift?.max_contribution ?? undefined,
      portion_count: gift?.portion_count ?? undefined,
      portion_amount: gift?.portion_amount ?? undefined,
      hide_progress: gift?.hide_progress ?? false,
    },
  });

  // Watch individual form fields to prevent infinite re-renders
  const watchedTitle = watch('title');
  const watchedDescription = watch('description');
  const watchedPrice = watch('price');
  // const watchedCategory = watch('category');
  const watchedLocation = watch('location');
  const watchedStoreUrl = watch('store_url');
  const watchedImageUrl = watch('image_url');
  const watchedPaymentType = watch('payment_type');
  const watchedMaxContribution = watch('max_contribution');
  const watchedPortionCount = watch('portion_count');
  const watchedPortionAmount = watch('portion_amount');
  const watchedHideProgress = watch('hide_progress') ?? false;

  // If amount becomes invalid, clear advanced payment selection
  useEffect(() => {
    const amountValid = typeof watchedPrice === 'number' && watchedPrice > 0;
    if (!amountValid && (watchedPaymentType === 'split' || watchedPaymentType === 'all_or_nothing')) {
      setValue('payment_type', undefined, { shouldDirty: true, shouldValidate: true });
    }
  }, [watchedPrice, watchedPaymentType, setValue]);

  // When in split mode, compute portion_amount from total price and qty
  useEffect(() => {
    const amountValid = typeof watchedPrice === 'number' && watchedPrice > 0;
    const qty = Math.max(1, Math.min(12, Number(watchedPortionCount ?? 1)));
    if (watchedPaymentType === 'split' && amountValid) {
      const portion = Number((watchedPrice / qty).toFixed(2));
      if (portion !== watchedPortionAmount) {
        setValue('portion_amount', portion, { shouldDirty: true, shouldValidate: false });
        if (qty !== watchedPortionCount) {
          setValue('portion_count', qty, { shouldDirty: false, shouldValidate: false });
        }
      }
    } else {
      // When leaving split mode or amount becomes invalid, clear split-specific fields
      if (watchedPortionCount != null) {
        setValue('portion_count', undefined, { shouldDirty: true, shouldValidate: false });
      }
      if (watchedPortionAmount != null) {
        setValue('portion_amount', undefined, { shouldDirty: true, shouldValidate: false });
      }
    }
  }, [watchedPaymentType, watchedPrice, watchedPortionCount, watchedPortionAmount, setValue]);

  // Notify parent of form changes for live preview
  useEffect(() => {
    // Compute effective payment_type: if split or all_or_nothing selected, use it.
    // Otherwise derive from price: amount => fixed_full, empty => flexible (open fund).
    const pt = watchedPaymentType;
    const effectiveType: PaymentType =
      pt === 'split' || pt === 'all_or_nothing'
        ? pt
        : watchedPrice
        ? 'fixed_full'
        : 'flexible';

    // Derive portion count and amount for preview
    const qty = Math.max(1, Math.min(12, Number(watchedPortionCount ?? 0)));
    const amountValid = typeof watchedPrice === 'number' && watchedPrice > 0;
    const effectivePortionCount = effectiveType === 'split' && amountValid ? qty : undefined;
    const effectivePortionAmount =
      effectiveType === 'split' && amountValid
        ? Number((Number(watchedPrice) / qty).toFixed(2))
        : undefined;

    onFormChange({
      title: watchedTitle,
      description: watchedDescription,
      price: watchedPrice,
      // category removed from form; keep existing on update
      location: watchedLocation,
      store_url: watchedStoreUrl,
      image_url: watchedImageUrl,
      payment_type: effectiveType,
      portion_count: effectivePortionCount,
      portion_amount: effectivePortionAmount,
      hide_progress: watchedHideProgress,
      max_contribution: watchedMaxContribution,
      // advanced payment fields are preview-only and not persisted in DB
    });
  }, [
    watchedTitle,
    watchedDescription,
    watchedPrice,
    // watchedCategory,
    watchedLocation,
    watchedStoreUrl,
    watchedImageUrl,
    watchedPaymentType,
    watchedMaxContribution,
    watchedPortionCount,
    watchedPortionAmount,
    watchedHideProgress,
    onFormChange
  ]);

  const onSubmit = async (data: GiftEditFormData) => {
    setLoading(true);
    setError('');
    setSuccess(false);

    try {
      const trimmedLocation = data.location?.trim() ?? null;
      const normalizedLocation = trimmedLocation ? trimmedLocation : null;
      const normalizedStoreUrl = data.store_url?.trim() ? data.store_url.trim() : null;
      const normalizedImageUrl = data.image_url?.trim() ? data.image_url.trim() : null;
      const finalPaymentType: PaymentType = data.payment_type ?? (data.price ? 'fixed_full' : 'flexible');

      const giftData: GiftUpsertPayload = {
        title: data.title,
        description: data.description?.trim() || null,
        price: typeof data.price === 'number' ? data.price : null,
        location: normalizedLocation,
        store_url: normalizedStoreUrl,
        image_url: normalizedImageUrl,
        payment_type: finalPaymentType,
        max_contribution: typeof data.max_contribution === 'number' ? data.max_contribution : null,
        portion_count: typeof data.portion_count === 'number' ? data.portion_count : null,
        portion_amount: typeof data.portion_amount === 'number' ? data.portion_amount : null,
        hide_progress: typeof data.hide_progress === 'boolean' ? data.hide_progress : null,
        // Explicitly preserve the original updated_at to maintain ordering
        updated_at: gift?.updated_at || new Date().toISOString(),
      };

      if (isEditing && gift) {
        // Update existing gift
        const { error: updateError } = await supabase
          .from('gifts')
          .update(giftData)
          .eq('id', gift.id);

        if (updateError) throw updateError;
        // Redirect back with toast indicator
        router.push('/mijn-cadeaulijst?t=updated');
      } else {
        // Create new gift
        // Try with short_id if column exists; fallback without it
        // Insert new gift with registry_id and sensible defaults
        const payload: GiftUpsertPayload & {
          registry_id: string;
          short_id?: string;
          sort_index: number;
        } = {
          ...giftData,
          registry_id: coupleId,
          short_id: generateShortId(),
          sort_index: Math.floor(Date.now() / 1000),
        };

        const { error: insErr } = await supabase.from('gifts').insert(payload);
        if (insErr) {
          // Retry without short_id if column missing
          const msg = String(insErr.message || '');
          if (msg.includes('short_id')) {
            const fallbackPayload = { ...payload };
            delete fallbackPayload.short_id;
            const { error } = await supabase.from('gifts').insert(fallbackPayload);
            if (error) throw error;
          } else {
            throw insErr;
          }
        }

        try { trackEvent('gift_created', { registry_id: coupleId, category: 'unknown' }); } catch {}
        // Redirect back with toast indicator for new gifts
        router.push('/mijn-cadeaulijst?t=added');
      }

      setSuccess(true);

    } catch (err: unknown) {
      console.error('Gift save error:', err);
      setError(err instanceof Error ? err.message : 'Er is een fout opgetreden');
    } finally {
      setLoading(false);
    }
  };


  if (success) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
          <Save className="h-8 w-8 text-green-600" />
        </div>
        <h3 className="text-lg font-semibold text-green-900 mb-2">
          {isEditing ? 'Cadeau bijgewerkt!' : 'Cadeau toegevoegd!'}
        </h3>
        <p className="text-green-700 mb-4">De wijzigingen zijn opgeslagen.</p>
        <Button
          onClick={() => router.push('/mijn-cadeaulijst')}
          className="bg-green-600 hover:bg-green-700"
        >
          Terug naar dashboard
        </Button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col py-8 px-6">
      {/* Image Preview moved to align with form width */}
      {/* Header */}
      <div className="mb-8">
        <Button
          variant="ghost"
          size="default"
          onClick={() => router.push(isEditing ? '/mijn-cadeaulijst' : '/cadeaus/inspiratie')}
          className="flex items-center space-x-2 text-gray-700 hover:text-gray-900 mb-6 -ml-2"
        >
          <ArrowLeft className="h-5 w-5" />
          <span>Terug</span>
        </Button>

        <div className="w-full">
          <h1 className="text-xl font-semibold text-gray-900 mb-3">
            {isEditing ? 'Cadeau bewerken' : (createHeaderTitle || 'Nieuw cadeau')}
          </h1>
          <p className="text-sm text-gray-600 mb-8">
            {isEditing ? 'Maak je cadeau uniek' : (createHeaderSubtitle || 'Voeg een nieuw cadeau toe aan jullie lijst')}
          </p>
        </div>
      </div>

      <div className="flex-1 w-full">

        {/* Image Preview with overlay edit button (aligned to form width) */}
        <div className="mb-8">
          <div
            className={`relative w-full aspect-video rounded-xl overflow-hidden ${
              isEditing
                ? 'border border-gray-200'
                : (watchedImageUrl ? 'border border-gray-200' : 'border-4 border-dashed border-gray-300')
            } bg-gray-100 cursor-pointer`}
            onClick={() => setIsImageModalOpen(true)}
            role="button"
            aria-label={isEditing ? 'Afbeelding bewerken' : 'Voeg een afbeelding toe'}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setIsImageModalOpen(true);
              }
            }}
          >
            {watchedImageUrl ? (
              <Image
                src={watchedImageUrl}
                alt="Gift preview"
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 50vw"
                onError={() => setValue('image_url', '', { shouldDirty: true, shouldValidate: true })}
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-50">
                <div className="flex flex-col items-center text-gray-500">
                  <ImagePlus className="h-10 w-10 mb-2 text-gray-400" />
                  <span className="text-sm font-medium">{isEditing ? 'Geen afbeelding' : 'Voeg een afbeelding toe'}</span>
                </div>
              </div>
            )}
            {isEditing && (
              <button
                type="button"
                onClick={() => setIsImageModalOpen(true)}
                className="absolute bottom-2 right-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/60 text-white backdrop-blur hover:bg-black/70 transition-colors shadow focus:outline-none focus:ring-2 focus:ring-white/60"
                aria-label="Afbeelding bewerken"
                title="Afbeelding bewerken"
              >
                <Pencil className="h-4 w-4" />
                <span>Bewerken</span>
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit(
          (data) => onSubmit(data),
          (errors) => {
            if (Object.keys(errors).length > 0) {
              const summary = Object.fromEntries(
                Object.entries(errors).map(([field, detail]) => {
                  let message = 'invalid';
                  if (detail && typeof detail === 'object') {
                    const maybeMessage = (detail as { message?: unknown }).message;
                    const maybeType = (detail as { type?: unknown }).type;
                    if (typeof maybeMessage === 'string' && maybeMessage.length > 0) {
                      message = maybeMessage;
                    } else if (typeof maybeType === 'string' && maybeType.length > 0) {
                      message = maybeType;
                    }
                  }
                  return [field, message];
                }),
              );
              console.warn('Form validation issues:', summary);
            }
            setError('Formulier bevat fouten. Controleer alle velden.');
          }
        )} className="space-y-8">
          {/* Gift Name */}
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-gray-700">Cadeaunaam</label>
            <Input
              {...register('title')}
              placeholder="Wat is het cadeau?"
              className={`rounded-md border-gray-300 px-3 py-2 text-sm focus:border-[#5E3C44] focus:ring-red-500 ${errors.title ? 'border-red-400' : ''}`}
            />
            {errors.title && (
              <p className="text-xs text-[#5E3C44] mt-1">{errors.title.message}</p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-gray-700">
              Beschrijving
            </label>
            <textarea
              {...register('description')}
              rows={3}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm placeholder:text-gray-400 focus:border-[#5E3C44] focus:ring-1 focus:ring-red-500 resize-none"
              placeholder="Vertel meer over dit cadeau..."
            />
          </div>

          {/* Amount */}
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-gray-700">
              Bedrag
            </label>
            <Input
              {...register('price', {
                setValueAs: (value: unknown) => {
                  const stringValue = String(value ?? '')
                    .trim()
                    .replace(',', '.');
                  if (stringValue === '') return undefined;
                  const numeric = Number(stringValue);
                  return Number.isFinite(numeric) ? numeric : undefined;
                },
              })}
              type="number"
              inputMode="decimal"
              step="0.01"
              min={0}
              onKeyDown={(e) => {
                const allowed = ['Backspace','Delete','Tab','ArrowLeft','ArrowRight','Home','End'];
                if (allowed.includes(e.key)) return;
                // Block exponent and signs
                if (e.key === 'e' || e.key === 'E' || e.key === '+' || e.key === '-') {
                  e.preventDefault();
                  return;
                }
                // Allow one decimal separator (either . or ,)
                if (e.key === '.' || e.key === ',') {
                  const el = e.currentTarget as HTMLInputElement;
                  if (el.value.includes('.') || el.value.includes(',')) {
                    e.preventDefault();
                  }
                  return;
                }
                // Only digits otherwise
                if (!/^[0-9]$/.test(e.key)) {
                  e.preventDefault();
                }
              }}
              onPaste={(e) => {
                const pasted = e.clipboardData?.getData('text') ?? '';
                const cleaned = pasted.replace(/[^0-9.,]/g, '');
                if (cleaned !== pasted) {
                  e.preventDefault();
                  const el = e.currentTarget as HTMLInputElement;
                  const start = el.selectionStart ?? el.value.length;
                  const end = el.selectionEnd ?? el.value.length;
                  const next = el.value.slice(0, start) + cleaned + el.value.slice(end);
                  el.value = next;
                  el.dispatchEvent(new Event('input', { bubbles: true }));
                }
              }}
              className="rounded-md border-gray-300 px-3 py-2 text-sm focus:border-[#5E3C44] focus:ring-red-500"
            />
            <p className="text-xs text-gray-500">
              Geen vast bedrag? Laat dit veld leeg voor een open bijdrage.
            </p>
          </div>

          {/* Payment Options */}
          <div className="space-y-4">
            <label className="block text-sm font-semibold text-gray-700">Betaalopties</label>

            {/* Segmented selector: only options beyond fixed/flexible */}
            {(() => {
              const amountValid = typeof watchedPrice === 'number' && watchedPrice > 0;
              const isActive = (value: PaymentType) => amountValid && watchedPaymentType === value;
              const toggleSelect = (v: 'split' | 'all_or_nothing') => {
                if (!amountValid) return;
                const nextValue: PaymentType | undefined = watchedPaymentType === v ? undefined : v;
                setValue('payment_type', nextValue, { shouldDirty: true, shouldValidate: true });
              };

              return (
                <div className="rounded-xl border border-gray-300 bg-white overflow-hidden divide-y divide-gray-200">
                  {/* Split option */}
                  {(() => { const show = amountValid ? watchedPaymentType !== 'all_or_nothing' : true; return show ? (
                  <button
                    type="button"
                    aria-pressed={isActive('split')}
                    disabled={!amountValid}
                    onClick={() => toggleSelect('split')}
                    className={`w-full flex items-center justify-between px-4 py-3 text-sm transition-colors ${
                      isActive('split')
                        ? 'bg-gray-200 text-gray-900'
                        : amountValid
                          ? 'bg-white text-gray-800 hover:bg-gray-50'
                          : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`inline-flex h-8 w-8 items-center justify-center rounded-md ${isActive('split') ? 'bg-gray-300' : 'bg-gray-50'}`}>
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                          <path d="m12 2 8 4-8 4-8-4 8-4Z"/>
                          <path d="m2 10 10 5 10-5"/>
                          <path d="m2 15 10 5 10-5"/>
                        </svg>
                      </span>
                      <div className="text-left">
                        <div className="font-medium">Opsplitsen in delen</div>
                        <div className={`text-xs ${amountValid ? (isActive('split') ? 'text-gray-700' : 'text-gray-500') : 'text-gray-400'}`}>Stel delen in (bijv. 6 × €25)</div>
                      </div>
                    </div>
                    {/* toggle visual */}
                    <span
                      className="relative inline-flex h-6 w-11 items-center rounded-full"
                      style={{ backgroundColor: isActive('split') ? '#9ca3af' : '#e5e7eb' }}
                    >
                      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${isActive('split') ? 'translate-x-5' : 'translate-x-1'}`} />
                    </span>
                  </button>
                  ) : null; })()}

                  {/* Split details inline under split bar */}
                  {isActive('split') && amountValid && (
                    <>
                      <div className="border-t border-gray-200 px-4 py-3 grid grid-cols-3 gap-3 items-center">
                        <div className="col-span-2">
                          <label className="block text-xs font-medium text-gray-500 mb-1">Aantal delen</label>
                          <div className="inline-flex items-center rounded-md border border-gray-300 overflow-hidden">
                            <button
                              type="button"
                              className="px-3 py-1.5 text-gray-700 hover:bg-gray-50"
                              onClick={() => {
                                const current = Math.max(1, Math.min(12, Number(watchedPortionCount ?? 1)));
                                const nextValue = Math.max(1, current - 1);
                                setValue('portion_count', nextValue, { shouldDirty: true, shouldValidate: true });
                              }}
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <div className="px-4 py-1.5 text-sm min-w-[3rem] text-center">
                              {Math.max(1, Math.min(12, Number(watchedPortionCount ?? 1)))}
                            </div>
                            <button
                              type="button"
                              className="px-3 py-1.5 text-gray-700 hover:bg-gray-50"
                              onClick={() => {
                                const current = Math.max(1, Math.min(12, Number(watchedPortionCount ?? 1)));
                                const nextValue = Math.min(12, current + 1);
                                setValue('portion_count', nextValue, { shouldDirty: true, shouldValidate: true });
                              }}
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        <div className="col-span-1">
                          <label className="block text-xs font-medium text-gray-500 mb-1">Portiebedrag</label>
                          <div className="px-3 py-2 rounded-md border border-gray-200 bg-gray-50 text-sm text-gray-800">
                            {(() => {
                              const qty = Math.max(1, Math.min(12, Number(watchedPortionCount ?? 1)));
                              const totalPrice = Number(watchedPrice ?? 0);
                              const portion = Number((totalPrice / qty).toFixed(2));
                              return formatPrice(portion);
                            })()}
                          </div>
                        </div>
                      </div>
                      <div className="px-4 py-3 border-t border-gray-200 flex items-center gap-2 text-gray-700">
                        <Euro className="h-4 w-4" />
                        <span className="text-sm">Totaal bedrag</span>
                        <span className="ml-auto font-medium">{formatPrice(watchedPrice || 0)}</span>
                      </div>
                    </>
                  )}

                  {/* All-or-nothing option (hidden when split active) */
                  }
                  {(() => { const show = amountValid ? watchedPaymentType !== 'split' : true; return show ? (
                  <button
                    type="button"
                    aria-pressed={isActive('all_or_nothing')}
                    disabled={!amountValid}
                    onClick={() => toggleSelect('all_or_nothing')}
                    className={`w-full flex items-center justify-between px-4 py-3 text-sm transition-colors ${
                      isActive('all_or_nothing')
                        ? 'bg-gray-200 text-gray-900'
                        : amountValid
                          ? 'bg-white text-gray-800 hover:bg-gray-50'
                          : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`inline-flex h-8 w-8 items-center justify-center rounded-md ${isActive('all_or_nothing') ? 'bg-gray-300' : 'bg-gray-50'}`}>
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                          <path d="M12 22a10 10 0 1 0-10-10 10 10 0 0 0 10 10Z"/>
                          <path d="M12 18a6 6 0 1 0-6-6 6 6 0 0 0 6 6Z"/>
                          <path d="M12 14a2 2 0 1 0-2-2 2 2 0 0 0 2 2Z"/>
                        </svg>
                      </span>
                      <div className="text-left">
                        <div className="font-medium">Alles of niets</div>
                        <div className={`text-xs ${amountValid ? (isActive('all_or_nothing') ? 'text-gray-700' : 'text-gray-500') : 'text-gray-400'}`}>Bedrag wordt alleen gehaald bij volledige dekking</div>
                      </div>
                    </div>
                    {/* toggle visual */}
                    <span
                      className="relative inline-flex h-6 w-11 items-center rounded-full"
                      style={{ backgroundColor: isActive('all_or_nothing') ? '#9ca3af' : '#e5e7eb' }}
                    >
                      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${isActive('all_or_nothing') ? 'translate-x-5' : 'translate-x-1'}`} />
                    </span>
                  </button>
                  ) : null; })()}

                  {/* Divider and hide-amount toggle row */}
                  <div className={`flex items-center justify-between px-4 py-3 ${watchedHideProgress ? 'bg-gray-200 text-gray-900' : 'bg-white'}`}>
                    <div className="flex items-center gap-3">
                      <span className={`inline-flex h-8 w-8 items-center justify-center rounded-md ${watchedHideProgress ? 'bg-gray-300 text-gray-800' : 'bg-gray-50 text-gray-600'}`}>
                        <EyeOff className="h-4 w-4" />
                      </span>
                      <div className="text-left">
                        <div className="text-sm font-medium">Verberg voortgang</div>
                        <div className={`text-xs ${watchedHideProgress ? 'text-gray-700' : 'text-gray-500'}`}>Verberg de voortgangsbalk voor gasten</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-pressed={!!watchedHideProgress}
                      onClick={() => setValue('hide_progress', !watchedHideProgress, { shouldDirty: true, shouldValidate: true })}
                      className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none"
                      style={{ backgroundColor: watchedHideProgress ? '#9ca3af' : '#e5e7eb' }}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${watchedHideProgress ? 'translate-x-5' : 'translate-x-1'}`}
                      />
                    </button>
                  </div>

                  {!amountValid && (
                    <div className="px-4 py-2 bg-gray-50 text-xs text-gray-500">Vul eerst een bedrag in om de bovenstaande opties te gebruiken.</div>
                  )}

                  {/* Hidden inputs for RHF registration (uncontrolled: values managed via setValue) */}
                  <input type="hidden" {...register('payment_type')} />
                  <input type="hidden" {...register('portion_count')} />
                  <input type="hidden" {...register('portion_amount')} />
                  <input type="hidden" {...register('hide_progress')} />
                </div>
              );
            })()}

            
          </div>

          {/* Category field verwijderd */}

          {/* Location field (optional) */}

          {/* Store Link */}
          {/* Location */}
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-gray-700">
              Locatie
            </label>
            <Input
              {...register('location')}
              type="text"
              className="rounded-md border-gray-300 px-3 py-2 text-sm focus:border-[#5E3C44] focus:ring-red-500"
            />
            <p className="text-xs text-gray-500">Optioneel</p>
          </div>

          {/* Store Link */}
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-gray-700">Link</label>
            <div>
              <Input
                {...register('store_url')}
                type="url"
                className="rounded-md border-gray-300 px-3 py-2 text-sm focus:border-[#5E3C44] focus:ring-red-500"
                onBlur={(e) => {
                  const v = (e.target.value || '').trim();
                  if (!v || v === 'https://') {
                    setValue('store_url', '', { shouldDirty: true, shouldTouch: true, shouldValidate: true });
                    return;
                  }
                  if (!/^https?:\/\//i.test(v)) {
                    setValue('store_url', `https://${v}`, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
                  }
                }}
                onPaste={(e) => {
                  const pasted = e.clipboardData?.getData('text')?.trim();
                  if (!pasted) return;
                  e.preventDefault();
                  const hasScheme = /^https?:\/\//i.test(pasted);
                  const cleaned = hasScheme ? pasted : `https://${pasted}`;
                  setValue('store_url', cleaned, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
                }}
              />
            </div>
            <p className="text-xs text-gray-500">Optioneel</p>
            {errors.store_url && (
              <p className="text-xs text-[#5E3C44] mt-1">{errors.store_url.message}</p>
            )}
          </div>

          {/* Image URL field removed as image is managed via top picker */}

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-sm text-[#5E3C44]">{error}</p>
            </div>
          )}

          {/* Save Button */}
          <div className="pb-10">
            <Button
              type="submit"
              disabled={loading || !isDirty || !(watchedTitle || '').trim()}
              className="w-full bg-[#5E3C44] hover:bg-[#4A2D35] text-white py-2.5 rounded-lg font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="h-4 w-4 mr-2" />
              {loading ? 'Opslaan...' : isEditing ? 'Cadeau bijwerken' : 'Cadeau toevoegen'}
            </Button>
          </div>

          {/* Delete gift (edit mode only) */}
          {isEditing && gift && (
            <div className="mt-2 border-t border-gray-100 pt-6 pb-10">
              <button
                type="button"
                onClick={async () => {
                  setConfirmDelete(true);
                  try {
                    if (gift?.id) {
                      const { count } = await supabase
                        .from('payments')
                        .select('id', { count: 'exact', head: true })
                        .eq('gift_id', gift.id);
                      setDeleteHasContribs(typeof count === 'number' && count > 0);
                    } else {
                      setDeleteHasContribs(null);
                    }
                  } catch {
                    setDeleteHasContribs(null);
                  } finally {
                    setDeleteDialogOpen(true);
                  }
                }}
                className="w-full text-center text-sm font-medium text-red-600 hover:text-red-700 mb-8"
              >
                Cadeau verwijderen
              </button>
            </div>
          )}
          {/* Trouly-styled confirm dialog for delete / hide */}
          {isEditing && gift && (
            <ConfirmDialog
              open={deleteDialogOpen}
              onOpenChange={(open) => { setDeleteDialogOpen(open); if (!open) setConfirmDelete(false); }}
              title={deleteHasContribs ? 'Cadeau verbergen?' : 'Cadeau verwijderen?'}
              message={deleteHasContribs
                ? 'Dit cadeau heeft al bijdragen ontvangen.\nAls je het verbergt, is het niet meer zichtbaar voor jullie gasten, maar blijft het in jullie overzicht bewaard als “Verwijderd” — zodat jullie bijdragen en herinneringen intact blijven. Deze actie kan niet meer worden teruggedraaid.'
                : 'Weet je zeker dat je dit cadeau wilt verwijderen? Dit kan niet ongedaan worden gemaakt.'}
              confirmLabel={deleteHasContribs ? 'Verbergen' : 'Verwijderen'}
              cancelLabel="Annuleren"
              onConfirm={async () => {
                if (!gift?.id || deleting) return;
                try {
                  setDeleting(true);
                  if (deleteHasContribs) {
                    await supabase.from('gifts').update({ is_hidden: true }).eq('id', gift.id);
                    router.push('/mijn-cadeaulijst?t=hidden');
                  } else {
                    const { error: delErr } = await supabase.from('gifts').delete().eq('id', gift.id);
                    if (delErr) throw delErr;
                    router.push('/mijn-cadeaulijst?t=deleted');
                  }
                } catch (e) {
                  console.error('Gift delete error:', e);
                  setError('Verwijderen mislukt. Probeer opnieuw.');
                } finally {
                  setDeleting(false);
                  setDeleteDialogOpen(false);
                }
              }}
            />
          )}
        </form>
      </div>
      {/* Image Selector Modal (Pexels/Unsplash) */}
      <BackdropSelectorModal
        isOpen={isImageModalOpen}
        onClose={() => setIsImageModalOpen(false)}
        coupleId={coupleId}
        skipPersistence
        uploadEndpoint="/api/upload-gift-image"
        title="Cadeau-afbeelding"
        subtitle="Kies of upload een afbeelding voor dit cadeau."
        searchPlaceholder="Zoek naar cadeau-afbeeldingen..."
        loadingLabel="Afbeeldingen laden…"
        onImageSelected={(url) => {
          setValue('image_url', url, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
        }}
      />
    </div>
  );
}
