"use client";

import type { CategorySlice, GrowthPoint } from '../_lib/types';

type Props = { growth: GrowthPoint[]; categories: CategorySlice[] };

export function DashboardCharts({ growth, categories }: Props) {
  const Empty = ({ text }: { text: string }) => (
    <div className="flex h-64 items-center justify-center text-sm text-gray-500">{text}</div>
  );

  // For now, render text summaries to avoid requiring a chart lib in production build
  const growthSummary = (() => {
    if (!growth?.length) return 'Nog geen data in deze periode';
    const last = growth[growth.length - 1];
    return `Laatste week (${last.week}): ${last.registries} registraties, ${last.gifts} cadeaus`;
  })();

  const categoriesSummary = (() => {
    if (!categories?.length) return 'Nog geen data in deze periode';
    const top = [...categories].sort((a, b) => b.value - a.value)[0];
    return `Top categorie: ${top.name} (${top.value})`;
  })();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="rounded-2xl border border-gray-200 bg-white/70 backdrop-blur p-4 shadow-sm">
        <h3 className="text-sm font-medium text-gray-900 mb-2">Registries & Gifts per week</h3>
        <Empty text={growthSummary} />
      </div>
      <div className="rounded-2xl border border-gray-200 bg-white/70 backdrop-blur p-4 shadow-sm">
        <h3 className="text-sm font-medium text-gray-900 mb-2">Gift categories</h3>
        <Empty text={categoriesSummary} />
      </div>
    </div>
  );
}
