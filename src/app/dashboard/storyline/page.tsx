"use client";

import React, { useMemo, useState } from 'react';
import { StorylineEditor } from '@/components/storyline/StorylineEditor';
import { StorylineViewer } from '@/components/storyline/StorylineViewer';
import { StorylineToggle } from '@/components/storyline/StorylineToggle';
import type { StoryStop, StoryViewMode } from '@/components/storyline/types';

const demoStops: StoryStop[] = [
  {
    id: 'flight-amsterdam-lisbon',
    title: 'Heenvlucht naar Lissabon',
    description: 'We beginnen onze reis met een vroege vlucht naar het zonnige Lissabon. ✈️',
    image_url: 'https://images.unsplash.com/photo-1548359638-6bbb0f4f37d1?w=1200&h=700&fit=crop',
    price: 250,
    order: 1,
  },
  {
    id: 'hotel-alfama',
    title: 'Boutique hotel in Alfama',
    description: 'Een charmant verblijf in de kleurrijke wijk Alfama, met uitzicht op de Taag.',
    image_url: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=1200&h=700&fit=crop',
    price: 300,
    order: 2,
  },
  {
    id: 'dinner-seafood',
    title: 'Seafood diner aan de haven',
    description: 'Verse zeevruchten, Portugese wijn en een gouden zonsondergang. 🌅',
    image_url: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=1200&h=700&fit=crop',
    price: 120,
    order: 3,
  },
  {
    id: 'sailing-day',
    title: 'Zeiltocht langs de kust',
    description: 'Een dag op het water – dolfijnen, verborgen baaien en kristalhelder water.',
    image_url: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=1200&h=700&fit=crop',
    price: 180,
    order: 4,
  },
];

export default function StorylineDashboardPage() {
  const [stops, setStops] = useState<StoryStop[]>(demoStops);
  const [mode, setMode] = useState<StoryViewMode>('story');

  const total = useMemo(() => stops.reduce((sum, s) => sum + (s.price || 0), 0), [stops]);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-screen-2xl px-6 lg:px-12 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Storyline bewerken</h1>
            <p className="text-sm text-gray-600">Creëer een stijlvolle reis met mijlpalen i.p.v. een statische lijst.</p>
          </div>
          <StorylineToggle mode={mode} onChange={setMode} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
            <StorylineEditor value={stops} onChange={setStops} />
            <div className="mt-4 text-sm text-gray-600">Totaal bijdrage (indicatief): <span className="font-semibold text-gray-900">€{total.toFixed(0)}</span></div>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="text-sm font-medium text-gray-900">Voorbeeld ({mode === 'story' ? 'Storyline' : 'Lijst'})</div>
            </div>
            <StorylineViewer
              stops={stops}
              mode={mode}
              onContribute={(s) => alert(`Bijdrage aan: ${s.title}`)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

