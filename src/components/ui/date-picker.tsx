'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

function formatYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseYMD(value?: string | null): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split('-').map((v) => Number(v));
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

const monthFormatter = new Intl.DateTimeFormat('nl-NL', { month: 'long', year: 'numeric' });
const weekdayShort = ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'];

export interface DatePickerProps {
  id?: string;
  value?: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

export function DatePicker({ id, value, onChange, disabled, placeholder = 'Selecteer datum', className }: DatePickerProps) {
  const selectedDate = useMemo(() => parseYMD(value), [value]);
  const today = useMemo(() => new Date(), []);
  const [open, setOpen] = useState(false);
  // Use a single Date object for the current calendar view (always the first of the month)
  const [viewDate, setViewDate] = useState<Date>(() => {
    const base = selectedDate ?? today;
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!open) return;
      const target = e.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  // Close popover when disabling
  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  const goPrevMonth = () => {
    setViewDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  };
  const goNextMonth = () => {
    setViewDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  };

  const viewYear = viewDate.getFullYear();
  const viewMonth = viewDate.getMonth();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDay = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun..6=Sat
  const offset = (firstDay + 6) % 7; // Monday-first offset
  const grid: Array<{ day: number | null }> = [];
  for (let i = 0; i < offset; i++) grid.push({ day: null });
  for (let d = 1; d <= daysInMonth; d++) grid.push({ day: d });
  while (grid.length % 7 !== 0) grid.push({ day: null });

  const headerLabel = monthFormatter.format(viewDate);

  const handleSelect = (day: number) => {
    const dt = new Date(viewYear, viewMonth, day);
    onChange(formatYMD(dt));
    setOpen(false);
  };

  const selectedKey = selectedDate ? formatYMD(selectedDate) : null;

  const baseTrigger = 'w-full rounded-xl border px-3 py-2 text-left text-sm flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-[#5E3C44]';
  const enabledTrigger = 'bg-white border-gray-300 text-gray-900 hover:border-gray-400';
  const disabledTrigger = 'bg-gray-50 border-gray-200 text-gray-500 cursor-not-allowed';

  return (
    <div ref={containerRef} className={`relative ${className || ''}`}>
      <button
        id={id}
        type="button"
        className={`${baseTrigger} ${disabled ? disabledTrigger : enabledTrigger} ${className || ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-disabled={disabled || undefined}
        data-disabled={disabled ? 'true' : undefined}
        onClick={() => !disabled && setOpen((o) => !o)}
      >
        <span className={`truncate ${value ? '' : 'text-gray-400'}`}>
          {value ? new Intl.DateTimeFormat('nl-NL', { day: '2-digit', month: 'long', year: 'numeric' }).format(parseYMD(value)!) : placeholder}
        </span>
        <CalendarIcon className={`h-4 w-4 ml-3 flex-shrink-0 ${disabled ? 'text-gray-400' : 'text-gray-500'}`} />
      </button>

      {open && !disabled && (
        <div className="absolute z-20 mt-2 w-full rounded-2xl border border-gray-200 bg-white/95 p-3 shadow-xl backdrop-blur-sm">
          <div className="flex items-center justify-between px-1 pb-2">
            <button
              type="button"
              onClick={goPrevMonth}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-gray-100"
              aria-label="Vorige maand"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="text-sm font-semibold capitalize text-gray-900 select-none">{headerLabel}</div>
            <button
              type="button"
              onClick={goNextMonth}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-gray-100"
              aria-label="Volgende maand"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 px-1 pb-2">
            {weekdayShort.map((w) => (
              <div key={w} className="text-center text-[11px] font-medium uppercase tracking-wide text-gray-500 select-none">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {grid.map((cell, idx) => {
              if (cell.day === null) return <div key={idx} className="h-9" />;
              const ymd = formatYMD(new Date(viewYear, viewMonth, cell.day));
              const isSelected = selectedKey === ymd;
              const isToday = ymd === formatYMD(today);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelect(cell.day!)}
                  className={`h-9 w-full rounded-md text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#5E3C44]
                    ${isSelected ? 'bg-[#5E3C44] text-white' : isToday ? 'bg-[#5E3C44]/10 text-[#5E3C44]' : 'text-gray-800 hover:bg-gray-100'}`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
