'use client';

import React from 'react';
import { PexelsImageModal } from './pexels-image-modal';
import type { Couple } from '@/types';

interface ImageSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  couple: Couple;
  onImageSelect: (imageUrl: string) => Promise<void>;
  // simplified: no crop selector
}

export function ImageSelectorModal({ isOpen, onClose, couple, onImageSelect }: ImageSelectorModalProps) {
  const handleImageSelected = async (imageUrl: string) => {
    await onImageSelect(imageUrl);
  };

  return (
    <>
      <PexelsImageModal isOpen={isOpen} onClose={onClose} coupleId={couple.id} onImageSelected={handleImageSelected} />
    </>
  );
}
