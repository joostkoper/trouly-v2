'use client';

import { Couple } from '@/types';
import Image from 'next/image';
import { formatWeddingDate } from '@/lib/format-wedding-date';
import { getCoverLayoutStyles, vPosToPercent, resolveLayoutFromCouple } from '@/lib/cover-layouts';
import { DEFAULT_COVER_IMAGE } from '@/lib/defaults';

interface SharedCoverSectionProps {
  couple: Couple;
  className?: string;
  nameFontClassName?: string;
  overlayTextColor?: string;
  overlayOpacityPct?: number;
}

export function SharedCoverSection({ couple, className = '', nameFontClassName, overlayTextColor, overlayOpacityPct }: SharedCoverSectionProps) {
  const defaultCoverImage = DEFAULT_COVER_IMAGE;
  const showWeddingDate = Boolean(couple.wedding_date && !couple.is_wedding_undecided);
  const formattedWeddingDate = formatWeddingDate(couple.wedding_date);

  const { base, hpos, vpos, talign } = resolveLayoutFromCouple(couple);
  const styles = getCoverLayoutStyles(base, hpos, talign);
  const vPercent = vPosToPercent(vpos, base);

  const horizJustify = styles.items === 'items-start' ? 'justify-start' : styles.items === 'items-end' ? 'justify-end' : 'justify-center';
  const contentClasses = `${styles.contentMaxWidth} ${styles.textAlign} ${styles.contentBoxClass ?? ''} ${styles.contentBoxPadding ?? ''}`;
  const overlayPct = typeof overlayOpacityPct === 'number' ? overlayOpacityPct : (couple.overlay_opacity ?? 0);
  const overlayClamped = Math.max(0, Math.min(100, Number(overlayPct) || 0));
  const overlayAlpha = overlayClamped / 100;

  return (
    <div className={`relative w-full h-[70vh] ${className}`}>
      <Image
        src={couple.cover_image_url || defaultCoverImage}
        alt="Cover"
        fill
        className={`object-cover ${styles.imagePosition}`}
        priority
        sizes="100vw"
      />

      <div className="absolute inset-0" style={{ backgroundColor: `rgba(0,0,0,${overlayAlpha})` }} />

      <div className={`absolute inset-0 ${styles.gradientClass}`} />

      <div className="absolute inset-0">
        <div className="w-full h-full mx-auto max-w-screen-2xl px-6 lg:px-12 relative">
          <div
            className={`absolute left-0 right-0 flex ${horizJustify}`}
            style={{ top: `${vPercent}%`, transform: 'translateY(-50%)' }}
          >
            <div className={contentClasses}>
              <h1
                className={`text-5xl md:text-6xl lg:text-7xl font-bold leading-tight ${styles.textAlign} ${nameFontClassName ?? ''}`}
                style={{ color: overlayTextColor || '#FFFFFF' }}
              >
                <div>{couple.partner1_name}</div>
                <div>& {couple.partner2_name}</div>
              </h1>

              {showWeddingDate && formattedWeddingDate && (
                <div className="mt-4 mb-6">
                  <p
                    className={`text-xl md:text-2xl ${styles.textAlign}`}
                    style={{ color: overlayTextColor || '#FFFFFF' }}
                  >
                    {formattedWeddingDate}
                  </p>
                </div>
              )}

              {couple.greeting && (
                <p
                  className={`text-lg md:text-xl leading-relaxed ${styles.textAlign}`}
                  style={{ color: overlayTextColor || '#FFFFFF' }}
                >
                  {couple.greeting}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
