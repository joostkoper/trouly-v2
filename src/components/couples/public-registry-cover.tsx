'use client';

import { Couple } from '@/types';
import Image from 'next/image';
import { formatWeddingDate } from '@/lib/format-wedding-date';
import { DEFAULT_COVER_IMAGE } from '@/lib/defaults';

interface PublicRegistryCoverProps {
  couple: Couple;
}

export function PublicRegistryCover({ couple }: PublicRegistryCoverProps) {
  const defaultCoverImage = DEFAULT_COVER_IMAGE;
  const showWeddingDate = Boolean(couple.wedding_date && !couple.is_wedding_undecided);
  const formattedWeddingDate = formatWeddingDate(couple.wedding_date);

  return (
    <div className="relative">
      <div className="relative w-full max-h-[500px] aspect-[16/9]">
        <Image
          src={couple.cover_image_url || defaultCoverImage}
          alt="Cover"
          fill
          className="object-cover"
          priority
          sizes="100vw"
        />
      </div>

      {/* Adjustable black overlay (fallbacks to 0% here; public cover not used widely) */}
      <div className="absolute inset-0" style={{ backgroundColor: 'rgba(0,0,0,0)' }} />
      {/* Subtle gradient overlay for text readability */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/10 to-transparent" />

      {/* Left-aligned content overlay with responsive padding */}
      <div className="absolute inset-0 flex flex-col justify-center px-8 md:px-16 lg:px-32">
          <div>
          <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold leading-tight">
            <div>{couple.partner1_name}</div>
            <div>& {couple.partner2_name}</div>
          </h1>
          <div
            className={`overflow-hidden transition-all duration-200 ease-in-out ${
              showWeddingDate ? 'opacity-100 translate-y-0 max-h-24 mt-4 mb-6' : 'opacity-0 -translate-y-1 max-h-0 mt-0 mb-0 pointer-events-none'
            }`}
          >
            {formattedWeddingDate && (
              <p
                className="text-xl md:text-2xl"
              >
                {formattedWeddingDate}
              </p>
            )}
          </div>
          {couple.greeting && (
            <p className="text-lg md:text-xl max-w-2xl leading-relaxed">
              {couple.greeting}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
