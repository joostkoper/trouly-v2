"use client";

import { useEffect, useMemo, useState } from 'react';

type Discount = {
  code: string;
  percent: number;
  active: boolean;
  note: string | null;
  max_uses: number | null;
  used_count: number;
  valid_from: string | null;
  valid_to: string | null;
  created_at: string;
};

export default function KortingscodesClient() {
  const [items, setItems] = useState<Discount[]>([]);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [percent, setPercent] = useState<number>(0);
  const [note, setNote] = useState('');
  const [maxUses, setMaxUses] = useState<string>('');
  const [validFrom, setValidFrom] = useState('');
  const [validTo, setValidTo] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/discounts', { cache: 'no-store' });
      const json = await res.json();
      setItems(json.items || []);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const canSave = useMemo(() => code.trim().length > 0 && percent >= 0 && percent <= 100, [code, percent]);

  const addDiscount = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      const payload = {
        code: code.trim().toUpperCase(),
        percent: Number(percent),
        note: note.trim() || null,
        max_uses: maxUses ? Number(maxUses) : null,
        valid_from: validFrom || null,
        valid_to: validTo || null,
      };
      const res = await fetch('/api/admin/discounts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (res.ok) {
        setCode(''); setPercent(0); setNote(''); setMaxUses(''); setValidFrom(''); setValidTo('');
        await load();
      }
    } finally { setSaving(false); }
  };

  const toggleActive = async (c: string, active: boolean) => {
    await fetch(`/api/admin/discounts/${encodeURIComponent(c)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ active }) });
    await load();
  };

  const remove = async (c: string) => {
    if (!confirm(`Code ${c} verwijderen?`)) return;
    await fetch(`/api/admin/discounts/${encodeURIComponent(c)}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="mx-auto max-w-4xl px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-semibold text-gray-900 mb-6">Kortingscodes (activatie)</h1>

      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm mb-8">
        <h2 className="text-lg font-medium text-gray-900 mb-3">Nieuwe code</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700">Code</label>
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Bijv. TROULY50" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Korting (%)</label>
            <input type="number" min={0} max={100} value={percent} onChange={(e) => setPercent(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-700">Notitie (optioneel)</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Max. gebruik (optioneel)</label>
            <input type="number" min={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Geldig vanaf</label>
            <input type="datetime-local" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Geldig t/m</label>
            <input type="datetime-local" value={validTo} onChange={(e) => setValidTo(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <div className="mt-4">
          <button onClick={addDiscount} disabled={!canSave || saving} className="rounded-full bg-[#5E3C44] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Opslaan…' : 'Opslaan'}</button>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-medium text-gray-900 mb-3">Beschikbare codes</h2>
        {loading ? (
          <p className="text-sm text-gray-600">Laden…</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-gray-600">Geen codes.</p>
        ) : (
          <div className="divide-y divide-gray-200">
            {items.map((it) => (
              <div key={it.code} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-gray-900">{it.code} <span className="text-gray-500 font-normal">• {it.percent}%</span></div>
                  <div className="text-xs text-gray-600">{it.active ? 'Actief' : 'Inactief'}{it.max_uses ? ` • ${it.used_count}/${it.max_uses}` : ''}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => toggleActive(it.code, !it.active)} className="rounded-full border border-gray-300 px-3 py-1 text-xs font-medium hover:bg-gray-50">{it.active ? 'Deactiveer' : 'Activeer'}</button>
                  <button onClick={() => remove(it.code)} className="rounded-full border border-red-300 text-red-700 px-3 py-1 text-xs font-medium hover:bg-red-50">Verwijder</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

