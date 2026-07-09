'use client';

import Image from 'next/image';
import { useMemo, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { ArrowDown, ArrowUp, ImagePlus, Lightbulb, Trash2 } from 'lucide-react';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Json } from '@/types';
import type { WeddingDateFormat, WeddingSiteSection, WeddingWelcomeContent } from '@/types/wedding-site';

const getString = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback);
const getArray = <T,>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
const getBool = (value: unknown, fallback = false) => (typeof value === 'boolean' ? value : fallback);

const ToggleSwitch = ({ checked }: { checked: boolean }) => (
  <span
    aria-hidden
    className={`pointer-events-none relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200 ${
      checked ? 'bg-[#5E3C44]' : 'bg-gray-200'
    }`}
  >
    <span
      className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ${
        checked ? 'translate-x-5' : 'translate-x-1'
      }`}
    />
  </span>
);

const DATE_FORMAT_OPTIONS: Array<{ value: WeddingDateFormat; label: string }> = [
  { value: 'default', label: 'Standaard (17 oktober 2025)' },
  { value: 'short', label: 'Kort (17 okt 2025)' },
  { value: 'numeric', label: 'Numeriek (17-10-2025)' },
];

export type SectionEditorProps = {
  section: WeddingSiteSection | null;
  registry?: {
    id: string;
    cover_image_url?: string | null;
  } | null;
  onChangeContent: (sectionId: string, content: Record<string, Json>) => void;
  onUploadCover?: (file: File) => Promise<string | null>;
};

export function SectionEditor({ section, registry, onChangeContent, onUploadCover }: SectionEditorProps) {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const content = useMemo(() => (section?.content ?? {}) as Record<string, Json>, [section]);

  if (!section) {
    return (
      <div className="rounded-2xl border border-dashed border-gray-200 bg-white/70 px-4 py-6 text-sm text-gray-600">
        Selecteer een sectie om de inhoud te bewerken.
      </div>
    );
  }

  const updateContent = (patch: Record<string, Json>) => {
    onChangeContent(section.id, { ...content, ...patch });
  };

  const handleUpload = async (file: File) => {
    if (!onUploadCover) return;
    setUploading(true);
    try {
      const url = await onUploadCover(file);
      if (url) {
        updateContent({ coverImageUrl: url });
      }
    } finally {
      setUploading(false);
    }
  };

  const renderAnnouncement = () => {
    const hasMessage = Object.prototype.hasOwnProperty.call(content, 'message');
    const messageValue = hasMessage ? getString(content.message) : getString(content.text);
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="announcement-headline">Headline</Label>
          <Input
            id="announcement-headline"
            value={getString(content.headline)}
            onChange={(event) => updateContent({ headline: event.target.value })}
          />
          <p className="text-xs text-gray-500">Houd het kort en krachtig.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="announcement-message">Message</Label>
          <Textarea
            id="announcement-message"
            className="min-h-[160px] resize-none"
            value={messageValue}
            onChange={(event) => updateContent({ message: event.target.value, text: null })}
          />
        </div>
        <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gray-500">
            <Lightbulb className="h-3.5 w-3.5" />
            Tip
          </div>
          <p className="mt-2">
            Deel updates over annuleringen, weersveranderingen, locatie-details en meer. De keuze is aan jullie.
          </p>
        </div>
      </div>
    );
  };

  const renderWelcome = () => {
    const welcomeContent = content as WeddingWelcomeContent;
    const coverImageUrl = getString(welcomeContent.coverImageUrl);
    const fallbackCover = registry?.cover_image_url || '';
    const showImage = getBool(welcomeContent.showImage, true);
    const isMultiDay = getBool(welcomeContent.isMultiDay, false);
    const dateFormat = (getString(welcomeContent.dateFormat, 'default') as WeddingDateFormat);
    return (
      <div className="space-y-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-gray-200 px-3 py-2">
            <div>
              <div className="text-sm font-medium text-gray-900">Afbeelding tonen</div>
              <p className="text-xs text-gray-500">Toon de grote foto onderaan de welcome sectie.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={showImage}
              onClick={() => updateContent({ showImage: !showImage })}
              className="inline-flex items-center"
            >
              <ToggleSwitch checked={showImage} />
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-gray-50">
            {coverImageUrl || fallbackCover ? (
              <div className="relative h-40">
                <Image
                  src={coverImageUrl || fallbackCover}
                  alt="Omslagfoto"
                  fill
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 320px"
                />
              </div>
            ) : (
              <div className="flex h-32 items-center justify-center text-xs text-gray-500">Geen omslagfoto</div>
            )}
            <div className="flex flex-wrap items-center gap-2 border-t border-gray-200 bg-white px-3 py-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-full border border-gray-300 px-3 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                disabled={uploading}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {uploading ? 'Uploaden...' : 'Upload omslagfoto'}
              </button>
              {coverImageUrl && (
                <button
                  type="button"
                  onClick={() => updateContent({ coverImageUrl: '' })}
                  className="text-xs text-gray-500 hover:text-gray-700"
                >
                  Verwijder
                </button>
              )}
              {!showImage && (
                <span className="text-xs text-gray-400">Afbeelding staat uitgeschakeld.</span>
              )}
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                handleUpload(file);
              }
              event.target.value = '';
            }}
          />
        </div>

        <div className="space-y-3">
          <Label htmlFor="welcome-names">Namen</Label>
          <Input
            id="welcome-names"
            value={getString(welcomeContent.names)}
            onChange={(event) => updateContent({ names: event.target.value })}
            placeholder="Bijv. Noor & Milan"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="welcome-date">Datum</Label>
            <DatePicker
              id="welcome-date"
              value={getString(welcomeContent.date)}
              onChange={(value) => updateContent({ date: value })}
              placeholder="Selecteer datum"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="welcome-location">Locatie</Label>
            <Input
              id="welcome-location"
              value={getString(welcomeContent.location)}
              onChange={(event) => updateContent({ location: event.target.value })}
              placeholder="Bijv. Amsterdam"
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-gray-200 px-3 py-2">
          <div>
            <div className="text-sm font-medium text-gray-900">Meerdaags event</div>
            <p className="text-xs text-gray-500">Toon een begin- en einddatum.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isMultiDay}
            onClick={() => updateContent({ isMultiDay: !isMultiDay })}
            className="inline-flex items-center"
          >
            <ToggleSwitch checked={isMultiDay} />
          </button>
        </div>

        {isMultiDay && (
          <div className="space-y-2">
            <Label htmlFor="welcome-end-date">Einddatum</Label>
            <DatePicker
              id="welcome-end-date"
              value={getString(welcomeContent.endDate)}
              onChange={(value) => updateContent({ endDate: value })}
              placeholder="Selecteer einddatum"
            />
          </div>
        )}

        <div className="space-y-2">
          <Label>Datumweergave</Label>
          <select
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
            value={dateFormat}
            onChange={(event) => updateContent({ dateFormat: event.target.value })}
          >
            {DATE_FORMAT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        <div className="space-y-3">
          <Label htmlFor="welcome-intro">Intro</Label>
          <Textarea
            id="welcome-intro"
            value={getString(welcomeContent.intro)}
            onChange={(event) => updateContent({ intro: event.target.value })}
            placeholder="Schrijf een warm welkom voor jullie gasten."
          />
        </div>

        <div className="space-y-3">
          <Label htmlFor="welcome-cta">CTA knop tekst</Label>
          <Input
            id="welcome-cta"
            value={getString(welcomeContent.ctaLabel, 'Bekijk onze cadeaulijst')}
            onChange={(event) => updateContent({ ctaLabel: event.target.value })}
          />
        </div>
      </div>
    );
  };

  const renderStory = () => (
    <div className="space-y-4">
      <div className="space-y-3">
        <Label htmlFor="story-title">Titel</Label>
        <Input
          id="story-title"
          value={getString(content.title, 'Ons verhaal')}
          onChange={(event) => updateContent({ title: event.target.value })}
        />
      </div>
      <div className="space-y-3">
        <Label htmlFor="story-body">Verhaal</Label>
        <Textarea
          id="story-body"
          value={getString(content.body)}
          onChange={(event) => updateContent({ body: event.target.value })}
          placeholder="Vertel hoe jullie elkaar leerden kennen..."
        />
      </div>
    </div>
  );

  const renderSchedule = () => {
    const days = getArray<Record<string, Json>>(content.days);

    const updateDays = (next: Record<string, Json>[]) => {
      updateContent({ days: next });
    };

    const addDay = () => {
      updateDays([
        ...days,
        {
          id: uuidv4(),
          label: 'Dag',
          date: '',
          moments: [],
        },
      ]);
    };

    const updateDay = (index: number, patch: Record<string, Json>) => {
      const next = [...days];
      next[index] = { ...(next[index] || {}), ...patch };
      updateDays(next);
    };

    const removeDay = (index: number) => {
      updateDays(days.filter((_, idx) => idx !== index));
    };

    const addMoment = (index: number) => {
      const day = days[index] || {};
      const moments = getArray<Record<string, Json>>(day.moments);
      const nextMoments = [
        ...moments,
        { id: uuidv4(), time: '', title: '', description: '' },
      ];
      updateDay(index, { moments: nextMoments });
    };

    const updateMoment = (dayIndex: number, momentIndex: number, patch: Record<string, Json>) => {
      const day = days[dayIndex] || {};
      const moments = getArray<Record<string, Json>>(day.moments);
      const nextMoments = [...moments];
      nextMoments[momentIndex] = { ...(nextMoments[momentIndex] || {}), ...patch };
      updateDay(dayIndex, { moments: nextMoments });
    };

    const removeMoment = (dayIndex: number, momentIndex: number) => {
      const day = days[dayIndex] || {};
      const moments = getArray<Record<string, Json>>(day.moments);
      const nextMoments = moments.filter((_, idx) => idx !== momentIndex);
      updateDay(dayIndex, { moments: nextMoments });
    };

    return (
      <div className="space-y-5">
        {days.map((day, index) => {
          const moments = getArray<Record<string, Json>>(day.moments);
          return (
            <div key={String(day.id || index)} className="rounded-2xl border border-gray-200 bg-white/80 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">Dag {index + 1}</div>
                <button
                  type="button"
                  onClick={() => removeDay(index)}
                  className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Verwijder
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Label</Label>
                  <Input
                    value={getString(day.label, '')}
                    onChange={(event) => updateDay(index, { label: event.target.value })}
                    placeholder="Bijv. Vrijdag"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Datum</Label>
                  <Input
                    value={getString(day.date, '')}
                    onChange={(event) => updateDay(index, { date: event.target.value })}
                    placeholder="Bijv. 12 juni"
                  />
                </div>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Momenten</Label>
                  <button
                    type="button"
                    onClick={() => addMoment(index)}
                    className="text-xs font-semibold text-gray-700 hover:text-gray-900"
                  >
                    + Moment toevoegen
                  </button>
                </div>
                {moments.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-gray-200 px-3 py-3 text-xs text-gray-500">
                    Voeg momenten toe voor deze dag.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {moments.map((moment, momentIndex) => (
                      <div key={String(moment.id || momentIndex)} className="rounded-xl border border-gray-100 bg-white p-3 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-400">Moment {momentIndex + 1}</div>
                          <button
                            type="button"
                            onClick={() => removeMoment(index, momentIndex)}
                            className="text-xs text-gray-500 hover:text-gray-700"
                          >
                            Verwijder
                          </button>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label>Tijd</Label>
                            <Input
                              value={getString(moment.time, '')}
                              onChange={(event) => updateMoment(index, momentIndex, { time: event.target.value })}
                              placeholder="Bijv. 14:00"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Titel</Label>
                            <Input
                              value={getString(moment.title, '')}
                              onChange={(event) => updateMoment(index, momentIndex, { title: event.target.value })}
                              placeholder="Bijv. Ceremonie"
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label>Beschrijving</Label>
                          <Textarea
                            value={getString(moment.description, '')}
                            onChange={(event) => updateMoment(index, momentIndex, { description: event.target.value })}
                            placeholder="Korte omschrijving"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <button
          type="button"
          onClick={addDay}
          className="inline-flex items-center justify-center rounded-full border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
        >
          + Dag toevoegen
        </button>
      </div>
    );
  };

  const renderFaq = () => {
    const items = getArray<Record<string, Json>>(content.items);

    const updateItems = (next: Record<string, Json>[]) => {
      updateContent({ items: next });
    };

    const addItem = () => {
      updateItems([...items, { id: uuidv4(), question: '', answer: '' }]);
    };

    const updateItem = (index: number, patch: Record<string, Json>) => {
      const next = [...items];
      next[index] = { ...(next[index] || {}), ...patch };
      updateItems(next);
    };

    const removeItem = (index: number) => {
      updateItems(items.filter((_, idx) => idx !== index));
    };

    const moveItem = (from: number, to: number) => {
      if (to < 0 || to >= items.length) return;
      const next = [...items];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      updateItems(next);
    };

    return (
      <div className="space-y-4">
        {items.map((item, index) => (
          <div key={String(item.id || index)} className="rounded-2xl border border-gray-200 bg-white/80 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-400">Vraag {index + 1}</div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => moveItem(index, index - 1)} className="text-gray-400 hover:text-gray-600">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => moveItem(index, index + 1)} className="text-gray-400 hover:text-gray-600">
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => removeItem(index)} className="text-gray-400 hover:text-gray-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Vraag</Label>
              <Input
                value={getString(item.question, '')}
                onChange={(event) => updateItem(index, { question: event.target.value })}
                placeholder="Bijv. Wat is de dresscode?"
              />
            </div>
            <div className="space-y-2">
              <Label>Antwoord</Label>
              <Textarea
                value={getString(item.answer, '')}
                onChange={(event) => updateItem(index, { answer: event.target.value })}
                placeholder="Bijv. Feestelijke kleding"
              />
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={addItem}
          className="inline-flex items-center justify-center rounded-full border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
        >
          + Vraag toevoegen
        </button>
      </div>
    );
  };

  const renderRegistry = () => (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Titel</Label>
        <Input
          value={getString(content.title, 'Cadeaulijst')}
          onChange={(event) => updateContent({ title: event.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label>Intro</Label>
        <Textarea
          value={getString(content.intro)}
          onChange={(event) => updateContent({ intro: event.target.value })}
          placeholder="Korte intro voor jullie cadeaulijst"
        />
      </div>
      <div className="space-y-2">
        <Label>Weergave</Label>
        <select
          className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
          value={getString(content.mode, 'embed')}
          onChange={(event) => updateContent({ mode: event.target.value })}
        >
          <option value="embed">Embed</option>
          <option value="link">Link</option>
        </select>
      </div>
      <div className="space-y-2">
        <Label>Link label</Label>
        <Input
          value={getString(content.linkLabel, 'Bekijk onze cadeaulijst')}
          onChange={(event) => updateContent({ linkLabel: event.target.value })}
        />
      </div>
    </div>
  );

  const renderTravel = () => (
    <div className="rounded-2xl border border-dashed border-gray-200 bg-white/70 px-4 py-6 text-sm text-gray-600">
      Deze sectie is nog niet beschikbaar. Binnenkort kun je hier reis- en verblijfstips delen.
    </div>
  );

  switch (section.type) {
    case 'announcement':
      return renderAnnouncement();
    case 'welcome':
      return renderWelcome();
    case 'story':
      return renderStory();
    case 'schedule':
      return renderSchedule();
    case 'faq':
      return renderFaq();
    case 'registry':
      return renderRegistry();
    case 'travel':
      return renderTravel();
    default:
      return null;
  }
}
