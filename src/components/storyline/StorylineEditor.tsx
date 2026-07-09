"use client";

import React, { useMemo, useState } from 'react';
import type { StoryStop } from './types';
import { Plus, ArrowUp, ArrowDown, Trash2, Image as ImageIcon } from 'lucide-react';

interface Props {
  value: StoryStop[];
  onChange: (stops: StoryStop[]) => void;
}

export function StorylineEditor({ value, onChange }: Props) {
  const [local, setLocal] = useState<StoryStop[]>(() => [...value].sort((a,b) => a.order - b.order));

  const nextOrder = useMemo(() => (local.length ? Math.max(...local.map(s => s.order)) + 1 : 1), [local]);

  const commit = (next: StoryStop[]) => {
    setLocal(next);
    onChange(next);
  };

  const addStop = () => {
    const id = crypto?.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2);
    commit([
      ...local,
      {
        id,
        title: 'Nieuwe mijlpaal',
        description: 'Beschrijf deze stap in jullie reis…',
        image_url: 'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=800&h=500&fit=crop',
        price: 100,
        order: nextOrder,
      },
    ]);
  };

  const removeStop = (id: string) => commit(local.filter((s) => s.id !== id));
  const moveUp = (idx: number) => {
    if (idx <= 0) return;
    const arr = [...local];
    [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
    // reindex order
    commit(arr.map((s, i) => ({ ...s, order: i + 1 })));
  };
  const moveDown = (idx: number) => {
    if (idx >= local.length - 1) return;
    const arr = [...local];
    [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
    commit(arr.map((s, i) => ({ ...s, order: i + 1 })));
  };

  const update = (id: string, patch: Partial<StoryStop>) => {
    commit(local.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">Huwelijksreis Storyline</h3>
        <button onClick={addStop} className="inline-flex items-center gap-2 rounded-full bg-black px-4 py-2 text-sm font-semibold text-white hover:bg-gray-900">
          <Plus className="h-4 w-4" />
          Stap toevoegen
        </button>
      </div>

      <div className="space-y-4">
        {local.sort((a,b) => a.order - b.order).map((s, idx) => (
          <div key={s.id} className="rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-start gap-4 p-4">
              <img src={s.image_url} alt={s.title} className="h-24 w-32 object-cover rounded-lg border" />
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-700">Titel</label>
                  <input className="w-full rounded-md border px-3 py-2 text-sm" value={s.title} onChange={(e) => update(s.id, { title: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">Prijs (€)</label>
                  <input type="number" className="w-full rounded-md border px-3 py-2 text-sm" value={s.price ?? ''} onChange={(e) => update(s.id, { price: e.target.value === '' ? null : Number(e.target.value) })} />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-medium text-gray-700">Beschrijving</label>
                  <textarea className="w-full rounded-md border px-3 py-2 text-sm min-h-[70px]" value={s.description} onChange={(e) => update(s.id, { description: e.target.value })} />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-medium text-gray-700">Afbeelding URL</label>
                  <div className="flex gap-2">
                    <input className="flex-1 rounded-md border px-3 py-2 text-sm" value={s.image_url} onChange={(e) => update(s.id, { image_url: e.target.value })} />
                    <a href={s.image_url} target="_blank" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm text-gray-700 hover:bg-gray-50" rel="noreferrer">
                      <ImageIcon className="h-4 w-4" />
                      Bekijken
                    </a>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <button onClick={() => moveUp(idx)} className="w-9 h-9 inline-flex items-center justify-center rounded-full border hover:bg-gray-50" title="Omhoog"><ArrowUp className="h-4 w-4" /></button>
                <button onClick={() => moveDown(idx)} className="w-9 h-9 inline-flex items-center justify-center rounded-full border hover:bg-gray-50" title="Omlaag"><ArrowDown className="h-4 w-4" /></button>
                <button onClick={() => removeStop(s.id)} className="w-9 h-9 inline-flex items-center justify-center rounded-full border border-red-300 text-red-600 hover:bg-red-50" title="Verwijderen"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

