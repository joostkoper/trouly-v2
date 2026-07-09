'use client';

import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { formatPrice } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Heart, Euro, Info } from 'lucide-react';
import type { Gift } from '@/types';
import { createSupabaseClient } from '@/lib/supabase';

interface GiftLivePreviewProps {
  previewData: Partial<Gift>;
  embedded?: boolean;
  minimal?: boolean; // hide header and note for clean embedding
}

export function GiftLivePreview({ previewData, embedded = false, minimal = false }: GiftLivePreviewProps) {
  const [customAmount, setCustomAmount] = useState<string>('0');
  const [paidTotal, setPaidTotal] = useState<number>(0);
  const [imageError, setImageError] = useState(false);
  const supabase = useMemo(() => createSupabaseClient(), []);
  const price = typeof previewData.price === 'number' ? previewData.price : undefined;
  const hideFunding = Boolean(previewData.hide_progress);
  const customNumber = Number(customAmount);
  const hasTypedValue = !Number.isNaN(customNumber) && customNumber > 0;
  // Show funding bar when there is a goal and it's not hidden
  const showFunding = typeof price === 'number' && price > 0 && !hideFunding;
  const mode = previewData.payment_type;
  const portionCountRaw = typeof previewData.portion_count === 'number' ? previewData.portion_count : undefined;
  const portionAmountRaw = typeof previewData.portion_amount === 'number' ? previewData.portion_amount : undefined;
  // Support large portion counts gracefully (no hard 12-cap for preview UI)
  const portionCount = Math.max(0, Math.min(50, Number(portionCountRaw || 0)));
  const portionAmount = typeof portionAmountRaw === 'number' && portionAmountRaw > 0
    ? portionAmountRaw
    : (typeof price === 'number' && portionCount > 0 ? Number((price / portionCount).toFixed(2)) : undefined);
  const [selectedQty, setSelectedQty] = useState<number>(1);

  // Load collected total for this gift when editing an existing gift
  useEffect(() => {
    const loadPaid = async () => {
      try {
        const gid = previewData.id;
        if (!gid) { setPaidTotal(0); return; }
        type PaymentRow = {
          amount: number | string | null;
          base_amount: number | null;
          metadata: Record<string, unknown> | null;
          status: string;
          gift_id: string;
        };
        const { data: pays } = await supabase
          .from('payments')
          .select('amount, base_amount, metadata, status, gift_id')
          .eq('gift_id', gid)
          .eq('status', 'succeeded')
          .returns<PaymentRow[]>();
        const total = (pays ?? []).reduce((accumulator, row) => {
          if (typeof row.base_amount === 'number' && Number.isFinite(row.base_amount)) {
            return accumulator + row.base_amount;
          }
          const metadata = row.metadata ?? {};
          const cents = typeof metadata.base_amount_cents === 'number' ? metadata.base_amount_cents : undefined;
          if (typeof cents === 'number' && !Number.isNaN(cents)) {
            return accumulator + cents / 100;
          }
          const amountValue = typeof row.amount === 'number'
            ? row.amount
            : parseFloat(String(row.amount ?? '0')) || 0;
          return accumulator + amountValue;
        }, 0);
        setPaidTotal(total);
      } catch {
        setPaidTotal(0);
      }
    };
    loadPaid();
  }, [previewData.id, supabase]);

  useEffect(() => {
    setImageError(false);
  }, [previewData.image_url]);

  // Compute a short domain label and a safe href for the store link
  let storeDomain: string | null = null;
  let storeHref: string | null = null;
  if (previewData.store_url) {
    const raw = String(previewData.store_url).trim();
    let url: URL | null = null;
    try {
      url = new URL(raw);
    } catch {
      try {
        url = new URL(`https://${raw}`);
      } catch {
        url = null;
      }
    }
    if (url) {
      let host = url.hostname.toLowerCase();
      if (host.startsWith('www.')) host = host.slice(4);
      storeDomain = host;
      storeHref = url.href;
    }
  }

  return (
    <div className={`${embedded ? 'py-6 px-6' : 'h-full bg-gray-50 py-8 px-6'}`}>
      <div className={minimal ? 'w-full' : 'max-w-lg mx-auto'}>
        {!minimal && (
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-gray-900">Voorbeeld</h2>
          </div>
        )}

        {/* Gift Preview Card */
        }
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100">

          {/* Image */}
          {previewData.image_url && !imageError ? (
            <div className="relative aspect-video w-full overflow-hidden">
              <Image
                src={previewData.image_url}
                alt={previewData.title || 'Cadeau preview'}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
                onError={() => setImageError(true)}
              />
            </div>
          ) : (
            <div className="relative aspect-video w-full bg-gray-100 flex items-center justify-center">
              <div className="text-center text-gray-500">
                <Heart className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Geen afbeelding</p>
              </div>
            </div>
          )}

          <div className="p-4">
            {/* Title */}
            <div className="mb-4">
              {(() => {
                const rawTitle = (previewData.title || '').trim();
                const hasTitle = rawTitle.length > 0;
                return (
                  <h3 className={`text-4xl leading-tight ${hasTitle ? 'font-bold text-gray-900' : 'font-semibold text-gray-400'}`}>
                    {hasTitle ? rawTitle : 'Cadeaunaam'}
                  </h3>
                );
              })()}
            </div>
            {/* Location (optional) with placeholder when empty */}
            {(() => {
              const locRaw = previewData.location;
              const hasLoc = typeof locRaw === 'string' && locRaw.trim().length > 0;
              return (
                <div className="mb-4 min-h-[1.25rem]">
                  {hasLoc ? (
                    <p className="text-sm font-semibold text-gray-900">{locRaw}</p>
                  ) : (
                    <p className="text-sm text-gray-400">Locatie</p>
                  )}
                </div>
              );
            })()}

            {/* Description with placeholder when empty */}
            <div className="mb-4 min-h-[2.5rem]">
              {previewData.description ? (
                <p className="text-sm text-gray-700 leading-relaxed">
                  {previewData.description}
                </p>
              ) : (
                <p className="text-sm text-gray-400 leading-relaxed">
                  Vertel wat jouw cadeau bijzonder maakt. Maak er iets leuks van – je kunt het later altijd nog aanpassen.
                </p>
              )}
            </div>

            {/* Store URL under description */}
            {storeDomain && storeHref && (
              <div className="mb-4">
                <a
                  href={storeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-[#5E3C44]"
                >
                  <span className="text-gray-500 mr-1">URL:</span>
                  <span>{storeDomain}</span>
                </a>
              </div>
            )}


            {/* Bijdrage-sectie */}
            <div className="border-t pt-4">
              {/* Voortgangsbalk (alleen tonen als doelbedrag > 0) */}
              {showFunding && (
                <div className="mb-6">
                  <p className="text-sm text-gray-600 mb-2">
                    {`${formatPrice(paidTotal)} opgehaald${typeof price === 'number' && price > 0 ? ` van ${formatPrice(price)} doel` : ''}`}
                  </p>
                  <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                    {(() => {
                      const pct = typeof price === 'number' && price > 0 ? Math.max(0, Math.min(100, Math.round((paidTotal / price) * 100))) : 0;
                      return <div className="h-full bg-[#5E3C44]" style={{ width: `${pct}%` }} />;
                    })()}
                  </div>
                </div>
              )}

              {mode === 'split' ? (
                <>
                  <p className="text-sm font-semibold text-gray-900 mb-2">
                    {`Geef één of meer delen${portionAmount ? ` van ${formatPrice(portionAmount)}` : ''}`}
                  </p>
                  <div>
                    <select
                      className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-[#5E3C44]"
                      value={selectedQty}
                      onChange={(e) => {
                        const v = Math.max(1, Math.min(Number(e.target.value) || 1, Math.max(1, portionCount)));
                        setSelectedQty(v);
                      }}
                      disabled={portionCount <= 0}
                    >
                      {Array.from({ length: Math.max(1, portionCount) }).map((_, i) => {
                        const val = i + 1;
                        const label = val === 1 ? '1 deel' : `${val} delen`;
                        return (
                          <option key={val} value={val}>{label}</option>
                        );
                      })}
                    </select>
                  </div>
                </>
              ) : mode === 'all_or_nothing' ? (
                <>
                  <p className="text-sm font-semibold text-gray-900 mb-2">
                    Schenk het volledige cadeau
                  </p>
                </>
              ) : mode === 'fixed_full' ? (
                <>
                  <p className="text-sm font-semibold text-gray-900 mb-2">
                    Schenk het volledige cadeau
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-gray-900 mb-2">
                    {showFunding ? `Geef een bedrag tot ${formatPrice(price!)}` : 'Geef een bedrag naar keuze'}
                  </p>
                  <div className="relative">
                    <Euro className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-black" />
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.01"
                      className={`pl-10 w-full appearance-none ${hasTypedValue ? 'text-gray-900' : 'text-gray-400'}`}
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      onFocus={() => {
                        if (customAmount === '0') setCustomAmount('');
                      }}
                      onBlur={(e) => {
                        const v = e.target.value.trim();
                        const n = Number(v);
                        if (!v || Number.isNaN(n) || n <= 0) {
                          setCustomAmount('0');
                        } else {
                          // normalize numeric string
                          setCustomAmount(String(n));
                        }
                      }}
                    />
                  </div>
                </>
              )}

              {/* CTA Button */}
              {(() => {
                let ctaAmount: number | undefined;
                if (mode === 'split') {
                  if (typeof portionAmount === 'number' && selectedQty > 0) {
                    ctaAmount = portionAmount * selectedQty;
                  }
                } else if (mode === 'all_or_nothing' || mode === 'fixed_full') {
                  // Full-price modes: always the complete gift amount.
                  if (typeof price === 'number' && price > 0) ctaAmount = price;
                } else {
                  // Flexible: use typed amount.
                  if (hasTypedValue) ctaAmount = customNumber;
                }

                const label = ctaAmount ? `Schenk ${formatPrice(ctaAmount)}` : 'Schenk bedrag';
                return (
                  <div className="mt-4">
                    <Button className="w-full rounded-lg bg-[#5E3C44] hover:bg-[#4A2D35] text-white" disabled>
                      <Heart className="h-4 w-4 mr-2" />
                      {label}
                    </Button>
                  </div>
                );
              })()}
            </div>
            {/* Hide native number spinners for this specific input */}
            <style jsx global>{`
              input[type='number'].appearance-none::-webkit-outer-spin-button,
              input[type='number'].appearance-none::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
              input[type='number'].appearance-none { -moz-appearance: textfield; }
            `}</style>

          </div>
        </div>

        {!minimal && (
          <p className="mt-4 text-sm text-gray-500 flex items-center gap-2">
            <Info className="h-4 w-4 text-black" aria-hidden />
            <span>Dit is een voorbeeld. Knoppen zijn uitgeschakeld.</span>
          </p>
        )}
      </div>
    </div>
  );
}
