'use client';

import { BackdropSelectorModal } from './backdrop-selector-modal';

interface PexelsImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  coupleId: string;
  onImageSelected?: (imageUrl: string) => void;
}

export function PexelsImageModal({
  isOpen,
  onClose,
  coupleId,
  onImageSelected
}: PexelsImageModalProps) {
  return (
    <BackdropSelectorModal
      isOpen={isOpen}
      onClose={onClose}
      coupleId={coupleId}
      onImageSelected={onImageSelected}
    />
  );
}