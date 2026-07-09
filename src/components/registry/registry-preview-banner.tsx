'use client';

import { useState } from 'react';
import { saveRegistryVisibility } from '@/lib/registry-visibility-client';
import { Button } from '@/components/ui/button';
import { Toast } from '@/components/ui/toast';
import { useToast } from '@/hooks/useToast';
import { Monitor, Lock, Globe } from 'lucide-react';
import type { Couple } from '@/types';

interface RegistryPreviewBannerProps {
  couple: Couple;
  onGoLive?: (couple: Couple) => void;
}

export function RegistryPreviewBanner({ couple, onGoLive }: RegistryPreviewBannerProps) {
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

      // Show toast notification
      showToast('Jullie cadeaulijst is nu openbaar');

      // Reload page after a short delay to update banner
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (error) {
      console.error('Error in handleGoLive:', error);
      showToast('Publiceren mislukt. Probeer het opnieuw.');
    } finally {
      setIsGoingLive(false);
    }
  };

  const isPublic = couple.is_public !== false; // Default to true if undefined

  return (
    <div className="w-full text-white sticky top-0 z-50">
      <div className="relative py-3 px-4">
        {/* Base dark backdrop with subtle brand tint in the middle */}
        <div className="absolute inset-0 bg-black/95" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/0 via-[#5E3C44]/45 to-black/0" />

        <div className="relative container mx-auto">
          <div className="max-w-6xl mx-auto flex items-center justify-between">
          {isPublic ? (
            // Public registry - center the "Preview" text
            <div className="flex-1 flex items-center justify-center space-x-3">
              <Monitor className="h-5 w-5" />
              <span className="font-medium">Voorbeeld</span>
            </div>
          ) : (
            // Private registry - show privacy message and Go Live button
            <>
              <div className="flex items-center space-x-3">
                <Lock className="h-5 w-5" />
                <span className="font-medium">
                  Deze cadeaulijst is alleen zichtbaar voor jullie.
                </span>
              </div>

              <Button
                onClick={handleGoLive}
                disabled={isGoingLive}
                className="bg-white text-[#5E3C44] hover:bg-gray-100 font-medium px-6 py-2 rounded-full"
                size="sm"
              >
                <Globe className="h-4 w-4 mr-2" />
                {isGoingLive ? 'Bezig...' : 'Maak Openbaar'}
              </Button>
            </>
          )}
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      <Toast
        message={toast.message}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
    </div>
  );
}
