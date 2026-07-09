'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { Couple } from '@/types';
import { formatWeddingDate } from '@/lib/format-wedding-date';
import { DEFAULT_COVER_IMAGE } from '@/lib/defaults';
import { getCoverLayoutStyles, vPosToPercent } from '@/lib/cover-layouts';
// No crop selector for cover image

interface CoverImageUploadProps {
  couple: Couple;
  onImageUpdate: (imageUrl: string | null) => Promise<void>;
  className?: string;
  nameFontClassName?: string;
  overlayTextColor?: string;
  overlayOpacityPct?: number; // 0..100
  baseId?: string | null;
  hposKey?: string | null;
  talignKey?: string | null;
  vposKey?: string | null;
  onCoupleUpdated?: (couple: Couple) => void;
}

export function CoverImageUpload({ couple, onImageUpdate, className = '', nameFontClassName, overlayTextColor, overlayOpacityPct, baseId, hposKey, vposKey, talignKey }: CoverImageUploadProps) {

  // Default high-quality cover image
  const defaultCoverImage = DEFAULT_COVER_IMAGE;
  const showWeddingDate = Boolean(couple.wedding_date && !couple.is_wedding_undecided);
  const formattedWeddingDate = formatWeddingDate(couple.wedding_date);

  const [previewUrl, setPreviewUrl] = useState<string | null>(
    couple.cover_image_url || defaultCoverImage
  );
  // No crop state for cover

  // Update preview URL when couple data changes
  useEffect(() => {
    setPreviewUrl(couple.cover_image_url || defaultCoverImage);
  }, [couple.cover_image_url, defaultCoverImage]);

  const containerClass = ['relative w-full h-[70vh]','data-[cover-preview]:block'].filter(Boolean).join(' ');

  const dateClasses =
    'overflow-hidden transition-all duration-200 ease-in-out ' +
    (showWeddingDate
      ? 'opacity-100 translate-y-0 max-h-24 mt-4 mb-6'
      : 'opacity-0 -translate-y-1 max-h-0 mt-0 mb-0 pointer-events-none');

  const styles = getCoverLayoutStyles(
    baseId ?? couple.cover_layout_base ?? null,
    hposKey ?? couple.cover_layout_hpos ?? null,
    talignKey ?? couple.cover_layout_talign ?? null,
  );
  const vPercent = vPosToPercent(
    vposKey ?? couple.cover_layout_vpos ?? null,
    baseId ?? couple.cover_layout_base ?? null,
  );

  const horizJustify = styles.items === 'items-start' ? 'justify-start' : styles.items === 'items-end' ? 'justify-end' : 'justify-center';

  return (
    <div className={containerClass} data-cover-preview="1">
      <Image
        src={previewUrl || defaultCoverImage}
        alt="Cover"
        fill
        priority
        sizes="100vw"
        quality={85}
        className={`object-cover ${styles.imagePosition}`}
        // Default center crop for simplicity
      />

      {/* Adjustable black overlay for readability */}
      {(() => {
        const pct = typeof overlayOpacityPct === 'number' ? overlayOpacityPct : (couple.overlay_opacity ?? 0);
        const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
        const alpha = clamped / 100;
        return <div className="absolute inset-0" style={{ backgroundColor: `rgba(0,0,0,${alpha})` }} />;
      })()}

      {/* Gradient overlay tuned to layout */}
      <div className={`absolute inset-0 ${styles.gradientClass}`} />

      <div className="absolute inset-0">
        <div className="w-full h-full mx-auto max-w-screen-2xl px-6 lg:px-12 relative">
          <div className={`absolute left-0 right-0 flex ${horizJustify} px-5 sm:px-6 md:px-8 lg:px-12`} style={{ top: `${vPercent}%`, transform: 'translateY(-50%)' }}>
            <div className={`${styles.contentMaxWidth} ${styles.textAlign} ${styles.contentBoxClass ?? ''} ${styles.contentBoxPadding ?? ''}`}>
              <h1
                className={`text-5xl md:text-6xl lg:text-7xl font-bold leading-tight ${styles.textAlign} ${nameFontClassName ?? ''}`}
                style={{ color: overlayTextColor || '#FFFFFF' }}
              >
                <div>{couple.partner1_name}</div>
                <div>& {couple.partner2_name}</div>
              </h1>
            <div className={dateClasses}>
              {formattedWeddingDate && (
                <p
                  className={`text-xl md:text-2xl ${styles.textAlign}`}
                  style={{ color: overlayTextColor || '#FFFFFF' }}
                >
                  {formattedWeddingDate}
                </p>
              )}
            </div>
            {couple.greeting && (
              <p className={`text-lg md:text-xl leading-relaxed ${styles.textAlign}`}
                 style={{ color: overlayTextColor || '#FFFFFF' }}>
                {couple.greeting}
              </p>
            )}
          </div>
            </div>
        </div>
      </div>
      {/* No crop selector for cover */}
    </div>
  );
}
