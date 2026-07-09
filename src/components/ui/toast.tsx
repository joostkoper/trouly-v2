'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface ToastProps {
  message: string;
  isVisible: boolean;
  onClose: () => void;
  duration?: number;
}

export function Toast({ message, isVisible, onClose, duration = 3000 }: ToastProps) {
  const [isShowing, setIsShowing] = useState(false);

  useEffect(() => {
    if (isVisible) {
      setIsShowing(true);

      const timer = setTimeout(() => {
        onClose();
      }, duration);

      return () => clearTimeout(timer);
    } else {
      setIsShowing(false);
    }
  }, [isVisible, duration, onClose]);

  const handleClick = () => {
    onClose();
  };

  if (!isVisible && !isShowing) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`
        fixed inset-x-4 top-4 mt-[env(safe-area-inset-top)] sm:inset-x-auto sm:right-6 sm:top-6 sm:mt-0 z-[9999]
        pointer-events-auto bg-white text-gray-900 px-4 py-3 rounded-xl border border-gray-200
        shadow-xl cursor-pointer transition-all duration-300 ease-in-out
        flex items-center gap-3 max-w-full sm:max-w-sm
        ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'}
      `}
      onClick={handleClick}
    >
      <span className="text-sm font-medium whitespace-normal break-words leading-relaxed">
        {message}
      </span>
      <button
        onClick={(e) => {
          e.stopPropagation();
          handleClick();
        }}
        className="ml-auto shrink-0 text-gray-400 hover:text-gray-600 transition-colors"
        aria-label="Close notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
