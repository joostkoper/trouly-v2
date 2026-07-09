'use client';

import { useState } from 'react';
import { saveRegistryVisibility } from '@/lib/registry-visibility-client';
import { Button } from '@/components/ui/button';
import { Eye, Globe } from 'lucide-react';
import { Toast } from '@/components/ui/toast';
import { useToast } from '@/hooks/useToast';
import type { Couple } from '@/types';

interface PreviewBannerProps {
  couple: Couple;
  onGoLive?: (couple: Couple) => void;
}

export function PreviewBanner({ couple, onGoLive }: PreviewBannerProps) {
  const [isGoingLive, setIsGoingLive] = useState(false);
  const { toast, showToast, hideToast } = useToast();

  const handleGoLive = async () => {
    setIsGoingLive(true);

    try {
      const result = await saveRegistryVisibility(couple.id, true);
      if (!result.ok) {
        showToast(result.missing?.length ? `Rond eerst af: ${result.missing.join(', ')}` : 'Publiceren mislukt. Probeer het opnieuw.');
        return;
      }

      // Update the couple object and notify parent
      const updatedCouple = { ...couple, is_public: true };
      onGoLive?.(updatedCouple);

      // Show success message
      showToast('Jullie cadeaulijst is nu openbaar');
    } catch (error) {
      console.error('Error in handleGoLive:', error);
      showToast('Publiceren mislukt. Probeer het opnieuw.');
    } finally {
      setIsGoingLive(false);
    }
  };

  return (
    <div className="w-full bg-black text-white py-3 px-4">
      <div className="container mx-auto">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Eye className="h-5 w-5" />
            <span className="font-medium">
              Your registry is only visible to you.
            </span>
          </div>

          <Button
            onClick={handleGoLive}
            disabled={isGoingLive}
            className="bg-white text-black hover:bg-gray-100 font-medium px-6"
            size="sm"
          >
            <Globe className="h-4 w-4 mr-2" />
            {isGoingLive ? 'Going Live...' : 'Go Live'}
          </Button>
        </div>
      </div>
      <Toast
        message={toast.message}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
    </div>
  );
}
