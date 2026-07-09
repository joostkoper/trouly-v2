"use client";

import { useEffect, useMemo, useState } from "react";
import { createSupabaseClient } from "@/lib/supabase";
import { isAdminEmail } from "@/lib/admin";
import type { Json } from "@/types";

type PaymentRow = {
  id: string;
  registry_id: string;
  gift_id: string | null;
  amount: number | string;
  base_amount?: number | null;
  fee_amount: number | string;
  net_amount?: number | string | null;
  guest_name?: string | null;
  guest_email?: string | null;
  message?: string | null;
  status: string;
  created_at: string;
  payment_method?: string | null;
  metadata?: Record<string, Json> | null;
  gift_title?: string | null;
};

export default function EmailsManagerPage() {
  const supabase = createSupabaseClient();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [registryId, setRegistryId] = useState<string>("");
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);
  const [overrideTo, setOverrideTo] = useState<string>("");
  const [previewHtml, setPreviewHtml] = useState<string>("");
  const [previewSubject, setPreviewSubject] = useState<string>("");
  const [previewTo, setPreviewTo] = useState<string | string[] | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);

  const env = process.env.NEXT_PUBLIC_APP_ENV || "development";
  const isDev = env !== "production";
  const [isAdmin, setIsAdmin] = useState<boolean>(false);

  useEffect(() => {
    const load = async () => {
      setError(null);
      setLoading(true);
      try {
        const { data: auth } = await supabase.auth.getUser();
        const user = auth.user;
        if (!user) { setError("Niet ingelogd"); setLoading(false); return; }
        const { data: reg } = await supabase
          .from('registries')
          .select('id, registry_members!inner(user_id, role)')
          .eq('registry_members.user_id', user.id)
          .in('registry_members.role', ['owner','editor'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!reg) { setError('Geen lijst gevonden'); setLoading(false); return; }
        const rid = reg.id;
        setRegistryId(rid);
        setIsAdmin(isAdminEmail(user.email));

        const { data: payments } = await supabase
          .from('payments')
          .select('id, registry_id, gift_id, amount, base_amount, fee_amount, net_amount, guest_name, guest_email, message, status, created_at, metadata, payment_method')
          .eq('registry_id', rid)
          .order('created_at', { ascending: false })
          .limit(3);
        const arr: PaymentRow[] = payments || [];

        // Enrich with gift title for preview
        const giftIds = Array.from(new Set(arr.map(r => r.gift_id).filter(Boolean)));
        const titleMap: Record<string, string> = {};
        if (giftIds.length > 0) {
          const { data: giftRows } = await supabase
            .from('gifts')
            .select('id,title')
            .in('id', giftIds as string[]);
          (giftRows || []).forEach((g) => { if (g?.id) titleMap[g.id] = g.title || ''; });
        }
        const enriched: PaymentRow[] = arr.map((r) => ({ ...r, gift_title: r.gift_id ? (titleMap[r.gift_id] || null) : null }));
        setRows(enriched);
        if (enriched.length > 0) setSelectedPaymentId(enriched[0].id);
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Kon gegevens niet laden';
        setError(message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [supabase]);

  const onSend = async (paymentId?: string, template?: string) => {
    if (!registryId) return;
    try {
      await fetch('/api/email-test/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registryId, paymentId: paymentId || null, overrideTo: overrideTo || null, template: template || null }),
      });
    } catch {
      // ignore
    } finally {
      // no-op
    }
  };

  const onPreview = async (paymentId?: string, template?: string) => {
    if (!registryId) return;
    setPreviewHtml("");
    setPreviewSubject("");
    setPreviewTo(null);
    try {
      const res = await fetch('/api/email-test/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registryId, paymentId: paymentId || null, template: template || null }),
      });
      const json = await res.json();
      if (res.ok && json?.html) {
        setPreviewHtml(String(json.html));
        setPreviewSubject(String(json.subject || ''));
        setPreviewTo(json.to || null);
        if (template) setSelectedTemplate(template);
      } else {
        setPreviewHtml(`<div style=\"font:14px system-ui\">Kon voorbeeld niet laden: ${json?.error || 'onbekende fout'}</div>`);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'onbekende fout';
      setPreviewHtml(`<div style=\"font:14px system-ui\">Voorbeeld mislukt: ${message}</div>`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-6 lg:px-8 py-12">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm text-center">
          <h1 className="text-xl font-semibold text-gray-900">E‑mails manager</h1>
          <p className="mt-2 text-gray-600">{error}</p>
        </div>
      </div>
    );
  }

  const selected = rows.find(r => r.id === selectedPaymentId) || null;
  const contributor = selected?.guest_name || 'Anoniem';
  const base = selected ? (typeof selected.base_amount === 'number' ? selected.base_amount : (parseFloat(String(selected.amount || 0)) || 0)) : 0;
  const when = selected ? new Date(selected.created_at).toLocaleString('nl-NL') : '';

  return (
    <div className="mx-auto max-w-5xl px-6 lg:px-8 py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">E‑mails manager</h1>
        <p className="text-sm text-gray-600">Voorbeeld en verzend beheer voor belangrijke e‑mails.</p>
      </header>

      {/* Recent payments selector */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm mb-8">
        <h2 className="text-lg font-semibold text-gray-900">Recente betalingen</h2>
        <p className="text-sm text-gray-600">Kies een betaling om gast- en koppelmails te testen.</p>
        <div className="mt-3 space-y-2">
          {rows.length === 0 && (
            <p className="text-sm text-gray-500">Geen betalingen gevonden.</p>
          )}
          {rows.map((r) => {
            const who = r.guest_name || 'Anoniem';
            const amount = typeof r.base_amount === 'number' ? r.base_amount : (parseFloat(String(r.amount || 0)) || 0);
            const dt = new Date(r.created_at).toLocaleString('nl-NL');
            return (
              <label key={r.id} className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-3 hover:bg-gray-50 cursor-pointer">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-900 truncate">{who} — €{amount.toFixed(2)}</div>
                  <div className="text-xs text-gray-500 truncate">Gift: {r.gift_title || '–'} • {dt}</div>
                </div>
                <input type="radio" name="paymentPick" checked={selectedPaymentId === r.id} onChange={() => setSelectedPaymentId(r.id)} className="h-4 w-4 text-[#5E3C44] focus:ring-[#5E3C44]" />
              </label>
            );
          })}
        </div>
      </section>

      {/* Guest emails */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm mb-8">
        <h2 className="text-lg font-semibold text-gray-900">Gasten</h2>
        <p className="text-sm text-gray-600">Naar de bijdrager. Kies boven een betaling.</p>
        <div className="mt-3 divide-y divide-gray-100">
          {[{key:'guest.confirmation', label:'Bevestiging bijdrage'}, {key:'guest.failed', label:'Mislukte betaling'}, {key:'guest.refund', label:'Terugbetaling'}].map(t => (
            <div key={t.key} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-gray-900">{t.label}</div>
                <div className="text-xs text-gray-500">Vereist betaling • gebruikt selectie hierboven</div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => onPreview(selectedPaymentId || undefined, t.key)} disabled={!selectedPaymentId} className={`rounded-full px-3 py-1.5 text-xs font-semibold text-white ${selectedPaymentId ? 'bg-[#5E3C44] hover:bg-[#4A2D35]' : 'bg-gray-400 cursor-not-allowed'}`}>Preview</button>
                <button onClick={() => onSend(selectedPaymentId || undefined, t.key)} disabled={!selectedPaymentId} className={`rounded-full px-3 py-1.5 text-xs font-semibold text-white ${selectedPaymentId ? 'bg-[#5E3C44] hover:bg-[#4A2D35]' : 'bg-gray-400 cursor-not-allowed'}`}>Stuur</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Couple emails */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm mb-8">
        <h2 className="text-lg font-semibold text-gray-900">Koppels</h2>
        <p className="text-sm text-gray-600">E‑mails voor het koppel. Gebruik recente betalingen voor context waar relevant.</p>
        <div className="mt-3 divide-y divide-gray-100">
          {[
            { key:'couple.welcome', label:'Welkomstmail' },
            { key:'couple.verify', label:'Bevestiging e‑mailadres' },
            { key:'couple.contribution', label:'Bijdrage ontvangen', needsPayment:true },
            { key:'couple.digest', label:'Dag/Week overzicht' },
            { key:'couple.payout', label:'Uitbetaling bevestigd' },
            { key:'couple.activation', label:'Activering bevestigd (eenmalige bijdrage)' },
            { key:'couple.reset', label:'Reset wachtwoord' },
            { key:'couple.security', label:'Beveiligingsmelding' },
          ].map(t => (
            <div key={t.key} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-gray-900">{t.label}</div>
                <div className="text-xs text-gray-500">{t.needsPayment ? 'Gebruikt betaling (selectie hierboven)' : 'Algemene melding'}</div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => onPreview(t.needsPayment ? (selectedPaymentId || undefined) : undefined, t.key)} disabled={t.needsPayment && !selectedPaymentId} className={`rounded-full px-3 py-1.5 text-xs font-semibold text-white ${(t.needsPayment && !selectedPaymentId) ? 'bg-gray-400 cursor-not-allowed' : 'bg-[#5E3C44] hover:bg-[#4A2D35]'}`}>Preview</button>
                <button onClick={() => onSend(t.needsPayment ? (selectedPaymentId || undefined) : undefined, t.key)} disabled={t.needsPayment && !selectedPaymentId} className={`rounded-full px-3 py-1.5 text-xs font-semibold text-white ${(t.needsPayment && !selectedPaymentId) ? 'bg-gray-400 cursor-not-allowed' : 'bg-[#5E3C44] hover:bg-[#4A2D35]'}`}>Stuur</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Override to + preview panel */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">Preview & verzenden</h2>
        <div className="mt-3 grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-6">
          <div className="space-y-3">
            <label className="block text-sm font-medium text-gray-700">Override ontvanger (optioneel)</label>
            <input value={overrideTo} onChange={(e) => setOverrideTo(e.target.value)} placeholder="bijv. jouw@e‑mail.nl" className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <div className="flex items-center gap-2">
              <button
                onClick={() => onSend(selectedPaymentId || undefined, selectedTemplate || undefined)}
                disabled={!selectedTemplate}
                className={`rounded-full px-4 py-2 text-sm font-semibold text-white ${selectedTemplate ? 'bg-[#5E3C44] hover:bg-[#4A2D35]' : 'bg-gray-400 cursor-not-allowed'}`}
              >
                Stuur e‑mail
              </button>
              <p className="text-xs text-gray-500">Eerst een template kiezen via “Preview”. In productie kan verzending beperkt zijn.</p>
            </div>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-3 min-h-[240px] overflow-auto">
            {previewHtml ? (
              <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
            ) : (
              <div className="text-sm text-gray-500">Geen preview.
                {selected ? (
                  <>
                    <div className="mt-2">Selectie: {contributor} — €{base.toFixed(2)} op {when}</div>
                  </>
                ) : null}
              </div>
            )}
            {previewSubject && <div className="mt-2 text-xs text-gray-600">Onderwerp: {previewSubject}</div>}
            {previewTo && <div className="mt-1 text-xs text-gray-600">Aan: {Array.isArray(previewTo) ? previewTo.join(', ') : previewTo}</div>}
          </div>
        </div>
      </section>
    </div>
  );
}
