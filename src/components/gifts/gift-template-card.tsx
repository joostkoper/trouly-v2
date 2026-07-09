'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { formatPrice } from '@/lib/utils';
import type { GiftTemplate } from '@/data/templates';

interface GiftTemplateCardProps {
  template: GiftTemplate;
  onSelect: (template: GiftTemplate) => void;
  showDetails?: boolean; // show price/description below title
}

export function GiftTemplateCard({ template, onSelect, showDetails = true }: GiftTemplateCardProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [template.image_url]);

  const handleSelect = async () => {
    setIsLoading(true);
    try {
      await onSelect(template);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="group relative bg-white rounded-xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-md transition-all duration-200 hover:-translate-y-1">
      {/* Image */}
      <div className="relative overflow-hidden bg-gray-100 aspect-[16/10]">
        {template.image_url && !imageError ? (
          <Image
            src={template.image_url}
            alt={template.title}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-200"
            sizes="(max-width: 1024px) 100vw, 33vw"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
            <span className="text-xs text-gray-500">Geen afbeelding</span>
          </div>
        )}

        {/* Add Button */}
        <button
          onClick={handleSelect}
          disabled={isLoading}
          className="absolute top-3 right-3 w-8 h-8 bg-white/90 backdrop-blur-sm hover:bg-white rounded-full flex items-center justify-center shadow-sm transition-all duration-200 hover:scale-110 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Plus className="h-4 w-4 text-gray-700" />
        </button>
      </div>

      {/* Content */}
      <div className="p-4">
        <div className="flex items-start justify-between mb-1">
          <h3 className="font-semibold text-gray-900 text-sm leading-5 line-clamp-2">
            {template.title}
          </h3>
          {showDetails && template.price && (
            <span className="text-sm font-medium text-green-600 ml-2 flex-shrink-0">
              {formatPrice(template.price)}
            </span>
          )}
        </div>
        {showDetails && (
          <p className="text-xs text-gray-600 line-clamp-2">
            {template.description}
          </p>
        )}
      </div>
    </div>
  );
}
