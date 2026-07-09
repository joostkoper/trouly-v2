'use client';

import { EyeOff, Globe, Lock, Monitor, Play, Share2, Smartphone, Unlock } from 'lucide-react';
import type { WeddingSiteVisibility } from '@/types/wedding-site';

type PreviewControlsProps = {
  device: 'desktop' | 'mobile';
  visibility: WeddingSiteVisibility;
  hasPassword: boolean;
  statusLabel?: string;
  onDeviceChange: (device: 'desktop' | 'mobile') => void;
  onOpenVisibility: () => void;
  onOpenPassword: () => void;
  onShare: () => void;
  onPreview: () => void;
};

export function PreviewControls({
  device,
  visibility,
  hasPassword,
  statusLabel,
  onDeviceChange,
  onOpenVisibility,
  onOpenPassword,
  onShare,
  onPreview,
}: PreviewControlsProps) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenVisibility}
          className="px-3 py-2 text-sm font-medium rounded-full bg-white/80 border border-gray-200 hover:bg-white flex items-center gap-2 transition-colors"
        >
          {visibility === 'public' ? (
            <>
              <Globe className="h-5 w-5 text-gray-600" />
              <div className="relative">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <div className="absolute inset-0 w-2 h-2 bg-green-400 rounded-full animate-ping opacity-75"></div>
              </div>
              <span>Openbaar</span>
            </>
          ) : (
            <>
              <EyeOff className="h-5 w-5 text-gray-600" />
              <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
              <span>Privé</span>
            </>
          )}
        </button>
        <button
          type="button"
          onClick={onOpenPassword}
          className={`inline-flex items-center justify-center rounded-full p-2 text-gray-700 transition-colors border ${
            hasPassword
              ? 'bg-[#5E3C44]/10 border-[#5E3C44]/40 hover:bg-[#5E3C44]/15'
              : 'bg-white/80 border-gray-200 hover:bg-white'
          }`}
          aria-label="Beheer wachtwoord"
        >
          {hasPassword ? <Lock className="h-4 w-4 text-[#5E3C44]" /> : <Unlock className="h-4 w-4 text-gray-600" />}
        </button>
        <div className="inline-flex items-center rounded-full border border-gray-200 bg-white p-1">
          <button
            type="button"
            onClick={() => onDeviceChange('desktop')}
            title="Desktop"
            aria-pressed={device === 'desktop'}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition ${
              device === 'desktop' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Monitor className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onDeviceChange('mobile')}
            title="Mobiel"
            aria-pressed={device === 'mobile'}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition ${
              device === 'mobile' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Smartphone className="h-4 w-4" />
          </button>
        </div>
        {statusLabel && (
          <span className="text-xs text-gray-500">{statusLabel}</span>
        )}
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onShare}
          className="rounded-full px-4 py-2 text-sm border border-[#5E3C44]/30 text-[#5E3C44] hover:bg-[#5E3C44]/10 flex items-center gap-2 transition-colors"
        >
          <Share2 className="w-4 h-4" />
          Delen
        </button>
        <button
          type="button"
          onClick={onPreview}
          className="bg-[#5E3C44] text-white rounded-full px-4 py-2 text-sm hover:bg-[#4A2D35] flex items-center gap-2 transition-colors"
        >
          <Play className="w-4 h-4" />
          Voorbeeld
        </button>
      </div>
    </div>
  );
}
