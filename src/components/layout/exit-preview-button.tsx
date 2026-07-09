'use client';

import { useRouter } from 'next/navigation';
import { EyeOff } from 'lucide-react';

export function ExitPreviewButton({ href = '/mijn-cadeaulijst' }: { href?: string }) {
  const router = useRouter();

  const handleExitPreview = () => {
    // Navigate back to the dashboard/editing view
    router.push(href);
  };

  return (
    <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-50">
      <button
        onClick={handleExitPreview}
        className="flex items-center space-x-2 px-6 py-3 rounded-full shadow-lg text-base font-semibold transition-colors bg-[#5E3C44] text-white hover:bg-[#4A2D35]"
      >
        <EyeOff className="h-5 w-5" />
        <span>Voorbeeld sluiten</span>
      </button>
    </div>
  );
}
