'use client';

import { useState } from 'react';
import { Globe, Lock, Monitor } from 'lucide-react';
import type { WeddingSite } from '@/types/wedding-site';
import { Toast } from '@/components/ui/toast';
import { useToast } from '@/hooks/useToast';

interface WebsitePreviewBannerProps {
  site: WeddingSite;
  onSiteUpdated?: (site: WeddingSite) => void;
}

export function WebsitePreviewBanner({ site, onSiteUpdated }: WebsitePreviewBannerProps) {
  const [isGoingLive, setIsGoingLive] = useState(false);
  const { toast, showToast, hideToast } = useToast();

  const handleGoLive = async () => {
    if (isGoingLive) return;
    setIsGoingLive(true);
    try {
      const res = await fetch(`/api/wedding-sites/${site.id}/visibility`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visibility: 'public' }),
      });
      if (!res.ok) {
        throw new Error('Failed to make website public');
      }
      const data = await res.json();
      onSiteUpdated?.(data.site as WeddingSite);
      showToast('Jullie website is nu openbaar.');
    } catch (error) {
      console.error('Failed to make website public', error);
      showToast('Failed to make website public. Please try again.');
    } finally {
      setIsGoingLive(false);
    }
  };

  const isPublic = site.visibility === 'public';

  return (
    <div className="w-full text-white sticky top-0 z-50">
      <div className="relative py-3 px-4">
        <div className="absolute inset-0 bg-black/95" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/0 via-[#5E3C44]/45 to-black/0" />

        <div className="relative container mx-auto">
          <div className="max-w-6xl mx-auto flex items-center justify-between">
            {isPublic ? (
              <div className="flex-1 flex items-center justify-center space-x-3">
                <Monitor className="h-5 w-5" />
                <span className="font-medium">Voorbeeld</span>
              </div>
            ) : (
              <>
                <div className="flex items-center space-x-3">
                  <Lock className="h-5 w-5" />
                  <span className="font-medium">
                    Deze website is alleen zichtbaar voor jullie.
                  </span>
                </div>

                <button
                  onClick={handleGoLive}
                  disabled={isGoingLive}
                  className="inline-flex items-center gap-2 bg-white text-[#5E3C44] hover:bg-gray-100 font-medium px-6 py-2 rounded-full"
                >
                  <Globe className="h-4 w-4" />
                  {isGoingLive ? 'Bezig...' : 'Maak Openbaar'}
                </button>
              </>
            )}
          </div>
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
