import { AlertTriangle, CheckCircle2, HardDrive, Mail } from 'lucide-react';
import type { PlatformHealth as PH } from '../_lib/types';

export function PlatformHealth({ errors7d, emailDeliverabilityPct, storageUsedGb, updatedAt }: PH) {
  const errorLevel = errors7d === 0 ? 'ok' : errors7d <= 10 ? 'warn' : 'bad';
  const errorColor = errorLevel === 'ok' ? 'text-emerald-600' : errorLevel === 'warn' ? 'text-amber-600' : 'text-red-600';

  return (
    <div className="rounded-2xl border border-gray-200 bg-white/70 backdrop-blur p-4 shadow-sm">
      <h3 className="text-sm font-medium text-gray-900 mb-3">Platform health</h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-900">
            {errorLevel === 'ok' ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <AlertTriangle className={`h-4 w-4 ${errorColor}`} />}
            Errors 7d
          </div>
          <div className={`mt-1 text-xl font-semibold ${errorColor}`}>{errors7d}</div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-900">
            <Mail className="h-4 w-4 text-gray-500" /> E‑mail deliverability
          </div>
          {typeof emailDeliverabilityPct === 'number' ? (
            <div className="mt-2">
              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-2 bg-[#5E3C44]" style={{ width: `${Math.max(0, Math.min(100, emailDeliverabilityPct))}%` }} />
              </div>
              <div className="text-xs text-gray-600 mt-1">{Math.round(emailDeliverabilityPct)}%</div>
            </div>
          ) : (
            <div className="mt-2 text-sm text-gray-500">—</div>
          )}
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-900">
            <HardDrive className="h-4 w-4 text-gray-500" /> Opslag
          </div>
          <div className="mt-2 text-sm text-gray-500">{typeof storageUsedGb === 'number' ? `${storageUsedGb.toFixed(1)} GB gebruikt` : '—'}</div>
        </div>
      </div>
      <div className="mt-3 text-xs text-gray-500">Laatst bijgewerkt: {new Date(updatedAt).toLocaleTimeString('nl-NL')}</div>
    </div>
  );
}

