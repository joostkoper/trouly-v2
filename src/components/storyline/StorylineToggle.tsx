"use client";

import React from 'react';
import type { StoryViewMode } from './types';

interface Props {
  mode: StoryViewMode;
  onChange: (m: StoryViewMode) => void;
  className?: string;
}

export function StorylineToggle({ mode, onChange, className = '' }: Props) {
  return (
    <div className={`inline-flex rounded-full border border-gray-200 bg-white p-1 shadow-sm ${className}`}>
      {(
        [
          { key: 'story', label: 'Storyline' },
          { key: 'list', label: 'Lijst' },
        ] as { key: StoryViewMode; label: string }[]
      ).map((opt) => (
        <button
          key={opt.key}
          type="button"
          onClick={() => onChange(opt.key)}
          className={`px-3 py-1.5 text-sm font-medium rounded-full transition-colors ${
            mode === opt.key ? 'bg-black text-white' : 'text-gray-700 hover:bg-gray-50'
          }`}
          aria-pressed={mode === opt.key}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

