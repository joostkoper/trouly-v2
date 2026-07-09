"use client";

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { Gift } from '@/types';
import { Heart, CheckCircle } from 'lucide-react';

interface GiftCardProps {
  gift: Gift;
  isOwner?: boolean;
  onClaim?: (gift: Gift) => void;
  showClaimButton?: boolean;
  isSelected?: boolean;
  selectionMode?: boolean;
  isDragVisual?: boolean;
  titleClassName?: string;
  onImageError?: () => void;
}

export function GiftCard({
  gift,
  isOwner = false,
  onClaim,
  showClaimButton = true,
  isSelected = false,
  selectionMode = false,
  isDragVisual = false,
  titleClassName,
  onImageError,
}: GiftCardProps) {
  const defaultImage = 'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=800&h=500&fit=crop';
  const [imageSrc, setImageSrc] = useState(gift.image_url || defaultImage);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
    setImageSrc(gift.image_url || defaultImage);
  }, [gift.image_url]);

  return (
    <div
      className={`group relative transition-all duration-300 ease-out ${
        selectionMode ? 'cursor-default' : 'cursor-pointer'
      }`}
    >
      <div
        className={`pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300 ease-out ${
          isSelected ? 'opacity-100 shadow-[0_18px_45px_rgba(94,60,68,0.18)]' : 'opacity-0'
        }`}
      />

      <div className="relative z-10">
        {/* Image Container */}
        <div
          className={`relative aspect-[16/10] bg-gray-100 rounded-xl overflow-hidden shadow-sm transition-all duration-300 ease-out transform ${
            isSelected
              ? 'shadow-[0_18px_45px_rgba(94,60,68,0.18)] scale-[0.99]'
              : 'group-hover:shadow-lg group-hover:scale-[1.02]'
          }`}
        >
          {/* Background Image (no placeholder). Hidden if it fails to load. */}
          {(!imageError && imageSrc) ? (
            <Image
              src={imageSrc}
              alt={gift.title}
              fill
              className={`object-cover ${isOwner && gift.is_hidden ? 'grayscale opacity-70' : ''}`}
              sizes="(max-width: 1024px) 100vw, 33vw"
              onError={() => {
                if (imageSrc !== defaultImage) {
                  setImageSrc(defaultImage);
                } else {
                  setImageError(true);
                  onImageError?.();
                }
              }}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
              <span className="text-xs text-gray-500">Geen afbeelding</span>
            </div>
          )}

          {/* Soft-deleted overlay for owners; else fall back to claimed */}
          {isOwner && gift.is_hidden ? (
            <div className="absolute inset-0 bg-black/20">
              <div
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 transform bg-white/95 backdrop-blur-sm rounded-lg px-3 py-2"
                title="Dit cadeau is niet zichtbaar voor gasten, maar blijft hier zichtbaar vanwege bestaande bijdragen."
              >
                <div className="flex items-center space-x-2 text-gray-800">
                  <CheckCircle className="h-5 w-5" />
                  <span className="text-sm font-medium">Verwijderd</span>
                </div>
              </div>
            </div>
          ) : gift.is_claimed ? (
            <div className="absolute inset-0 bg-black/20">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 transform bg-white/95 backdrop-blur-sm rounded-lg p-3">
                <div className="flex items-center space-x-2 text-green-700">
                  <CheckCircle className="h-5 w-5" />
                  <span className="text-sm font-medium">Reserved</span>
                </div>
              </div>
            </div>
          ) : null}

          {/* Claim button for guests */}
          {!gift.is_claimed && !gift.is_hidden && showClaimButton && !isOwner && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onClaim?.(gift);
                }}
                className="flex items-center space-x-2 rounded-lg bg-[#5E3C44] px-4 py-2 font-medium text-white transition-colors hover:bg-[#4A2D35]"
              >
                <Heart className="h-4 w-4" />
                <span>Reserve</span>
              </button>
            </div>
          )}
        </div>

        {/* Title below image */}
        <div className={isDragVisual ? 'bg-gray-50' : ''}>
          <h3
            className={`mt-2 text-sm font-medium leading-tight transition-colors duration-300 ${
              isSelected ? 'text-[#5E3C44]' : 'text-gray-900'
            } ${titleClassName ?? ''}`}
          >
            {gift.title}
          </h3>
        </div>
      </div>
    </div>
  );
}
