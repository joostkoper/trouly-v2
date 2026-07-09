"use client";

import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';

type Props = {
  label: string;
  value: string;
  deltaPct?: number | null;
  icon?: ReactNode;
  hint?: string;
  spark?: number[];
  colorHex?: string;
};

export function KpiCard({ label, value, deltaPct, icon, hint, spark, colorHex = '#5E3C44' }: Props) {
  const hasDelta = typeof deltaPct === 'number' && isFinite(deltaPct);
  const positive = (deltaPct || 0) >= 0;
  const deltaLabel = hasDelta ? `${positive ? '+' : ''}${Math.round((deltaPct || 0) * 10) / 10}%` : null;
  const data = (spark || []).map((v, i) => ({ i, v }));

  return (
    <div className="rounded-2xl border border-gray-200 bg-white/70 backdrop-blur p-5 shadow-sm hover:shadow transition">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm text-gray-600">{label}</div>
          <div className="mt-1 text-2xl font-semibold text-gray-900">{value}</div>
          {hint && <div className="text-xs text-gray-500 mt-1">{hint}</div>}
        </div>
        {icon && <div className="text-gray-500">{icon}</div>}
      </div>
      {data.length > 0 && (
        <Sparkline data={data.map(d => d.v)} color={colorHex} />
      )}
      {hasDelta && (
        <div className="mt-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
             aria-label={`Verandering ${deltaLabel}`}>
          {positive ? (
            <ArrowUpRight className="h-4 w-4 text-emerald-600" />
          ) : (
            <ArrowDownRight className="h-4 w-4 text-red-600" />
          )}
          <span className={positive ? 'text-emerald-700' : 'text-red-700'}>{deltaLabel}</span>
          <span className="sr-only">t.o.v. vorige periode</span>
        </div>
      )}
    </div>
  );
}

function Sparkline({ data, color }: { data: number[]; color: string }) {
  const w = 160;
  const h = 36;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = Math.max(1, max - min);
  const step = data.length > 1 ? (w - 2) / (data.length - 1) : w - 2;
  const points = data.map((v, i) => {
    const x = 1 + i * step;
    const y = h - 4 - ((v - min) / span) * (h - 8);
    return `${x},${y}`;
  }).join(' ');
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} className="mt-3">
      <polyline fill="none" stroke={color} strokeWidth="2" points={points} />
    </svg>
  );
}
