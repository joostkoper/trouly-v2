'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, Layout, Loader2, Paintbrush } from 'lucide-react';
import { WebsiteRenderer } from '@/components/wedding/WebsiteRenderer';
import { SectionEditor } from '@/components/wedding/builder/SectionEditor';
import { SectionList } from '@/components/wedding/builder/SectionList';
import { WebsiteBuilderSidebar } from '@/components/wedding/builder/WebsiteBuilderSidebar';
import { PreviewControls } from '@/components/wedding/builder/PreviewControls';
import { WebsitePasswordModal } from '@/components/wedding/website-password-modal';
import { WebsiteShareModal } from '@/components/wedding/website-share-modal';
import { WebsiteVisibilityModal } from '@/components/wedding/website-visibility-modal';
import { ColorPicker } from '@/components/ui/color-picker';
import { Label } from '@/components/ui/label';
import { Toast } from '@/components/ui/toast';
import { useToast } from '@/hooks/useToast';
import { DEFAULT_WEDDING_THEME, WEDDING_THEME_PRESETS, WEDDING_SECTION_DEFINITIONS, type WeddingThemePreset, type WeddingThemeConfig } from '@/lib/wedding-site-defaults';
import { FONT_OPTIONS } from '@/lib/fonts';
import type { WeddingSite, WeddingSiteSection, WeddingSiteTheme } from '@/types/wedding-site';
import type { Json } from '@/types';

const getString = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback);
const sectionLabelMap = WEDDING_SECTION_DEFINITIONS.reduce<Record<string, string>>((acc, item) => {
  acc[item.type] = item.label;
  return acc;
}, {});

type ThemeDraft = WeddingThemeConfig;

type RegistrySummary = {
  id: string;
  slug?: string | null;
  partner1_name?: string | null;
  partner2_name?: string | null;
  wedding_date?: string | null;
  cover_image_url?: string | null;
};

const resolveThemeDraft = (theme?: WeddingSiteTheme | null): ThemeDraft => {
  const preset = (theme?.preset as WeddingThemePreset) || DEFAULT_WEDDING_THEME.preset;
  const base = WEDDING_THEME_PRESETS[preset] ?? DEFAULT_WEDDING_THEME;
  const colors = theme?.colors ?? {};
  const fonts = theme?.fonts ?? {};
  const layout = theme?.layout ?? {};
  return {
    preset: base.preset,
    colors: {
      primary: getString(colors.primary, base.colors.primary),
      background: getString(colors.background, base.colors.background),
      text: getString(colors.text, base.colors.text),
      muted: getString(colors.muted, base.colors.muted),
    },
    fonts: {
      heading: getString(fonts.heading, base.fonts.heading),
      body: getString(fonts.body, base.fonts.body),
    },
    layout: {
      pageWidth: (layout.pageWidth as 'contained' | 'full') || base.layout.pageWidth,
      sectionSpacing: (layout.sectionSpacing as 'sm' | 'md' | 'lg') || base.layout.sectionSpacing,
    },
  };
};

export default function WeddingWebsiteBuilderPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast, showToast, hideToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [site, setSite] = useState<WeddingSite | null>(null);
  const [themeDraft, setThemeDraft] = useState<ThemeDraft | null>(null);
  const [sections, setSections] = useState<WeddingSiteSection[]>([]);
  const [registry, setRegistry] = useState<RegistrySummary | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showVisibilityModal, setShowVisibilityModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  const themeSaveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sectionSaveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const saveStatusTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeTab = (searchParams?.get('tab') as 'design' | 'content' | null) ?? 'design';
  const selectedSectionId = searchParams?.get('section');
  const deviceParam = searchParams?.get('device');
  const device = deviceParam === 'mobile' ? 'mobile' : 'desktop';

  const selectedSection = useMemo(() => {
    if (!selectedSectionId) return null;
    return sections.find((section) => section.id === selectedSectionId) ?? null;
  }, [sections, selectedSectionId]);

  const updateQuery = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams?.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    });
    const query = params.toString();
    router.replace(`/website/builder${query ? `?${query}` : ''}`);
  };

  const assertOk = async (res: Response, fallbackMessage: string) => {
    if (res.ok) return;
    const body = await res.json().catch(() => null) as { error?: string } | null;
    throw new Error(body?.error || fallbackMessage);
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const res = await fetch('/api/wedding-sites/current', { credentials: 'include' });
      if (res.status === 401) {
        router.push('/auth');
        return;
      }
      if (res.status === 404) {
        setLoadError('We konden geen registry vinden. Rond eerst de onboarding af in jullie cadeaulijst.');
        setLoading(false);
        return;
      }
      if (!res.ok) {
        setLoadError('We konden de websitebuilder niet laden. Probeer opnieuw.');
        setLoading(false);
        return;
      }
      const data = await res.json();
      setSite(data.site);
      setSections((data.sections ?? []).sort((a: WeddingSiteSection, b: WeddingSiteSection) => a.sort_order - b.sort_order));
      setThemeDraft(resolveThemeDraft(data.theme));
      setRegistry(data.registry ?? null);
      setLoading(false);
    };

    load();
  }, [router]);

  const updateSaveStatus = (status: 'saving' | 'saved' | 'error') => {
    setSaveStatus(status);
    if (status === 'saved') {
      if (saveStatusTimeout.current) clearTimeout(saveStatusTimeout.current);
      saveStatusTimeout.current = setTimeout(() => setSaveStatus('idle'), 2000);
    }
  };

  const runSave = async (action: () => Promise<void>) => {
    updateSaveStatus('saving');
    try {
      await action();
      updateSaveStatus('saved');
    } catch (error) {
      console.error('Save failed', error);
      updateSaveStatus('error');
      showToast('Opslaan mislukt. Probeer opnieuw.');
    }
  };

  const scheduleThemeSave = (nextTheme: ThemeDraft) => {
    if (!site) return;
    if (themeSaveTimeout.current) {
      clearTimeout(themeSaveTimeout.current);
    }
    themeSaveTimeout.current = setTimeout(() => {
      runSave(async () => {
        const res = await fetch(`/api/wedding-sites/${site.id}/theme`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            preset: nextTheme.preset,
            colors: nextTheme.colors,
            fonts: nextTheme.fonts,
            layout: nextTheme.layout,
          }),
        });
        await assertOk(res, 'Theme save failed');
      });
    }, 500);
  };

  const scheduleSectionSave = (sectionId: string, content: Record<string, Json>) => {
    if (!site) return;
    if (sectionSaveTimers.current[sectionId]) {
      clearTimeout(sectionSaveTimers.current[sectionId]);
    }
    sectionSaveTimers.current[sectionId] = setTimeout(() => {
      runSave(async () => {
        const res = await fetch(`/api/wedding-sites/sections/${sectionId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content }),
        });
        await assertOk(res, 'Section save failed');
      });
    }, 500);
  };

  const handleTabChange = (tab: 'design' | 'content') => {
    updateQuery({
      tab,
      section: selectedSection?.id ?? null,
    });
  };

  const handleSectionSelect = (sectionId: string) => {
    updateQuery({ tab: 'content', section: sectionId });
  };

  const handleDeviceChange = (next: 'desktop' | 'mobile') => {
    updateQuery({ device: next });
  };

  const updateTheme = (patch: Partial<ThemeDraft>) => {
    if (!themeDraft) return;
    const next = { ...themeDraft, ...patch } as ThemeDraft;
    setThemeDraft(next);
    scheduleThemeSave(next);
  };

  const updateThemeColors = (patch: Partial<ThemeDraft['colors']>) => {
    if (!themeDraft) return;
    const next = { ...themeDraft, colors: { ...themeDraft.colors, ...patch } };
    setThemeDraft(next);
    scheduleThemeSave(next);
  };

  const updateThemeFonts = (patch: Partial<ThemeDraft['fonts']>) => {
    if (!themeDraft) return;
    const next = { ...themeDraft, fonts: { ...themeDraft.fonts, ...patch } };
    setThemeDraft(next);
    scheduleThemeSave(next);
  };

  const updateThemeLayout = (patch: Partial<ThemeDraft['layout']>) => {
    if (!themeDraft) return;
    const next = { ...themeDraft, layout: { ...themeDraft.layout, ...patch } };
    setThemeDraft(next);
    scheduleThemeSave(next);
  };

  const handleSectionContentChange = (sectionId: string, content: Record<string, Json>) => {
    setSections((prev) => prev.map((section) => (section.id === sectionId ? { ...section, content } : section)));
    scheduleSectionSave(sectionId, content);
  };

  const handleToggleSection = (sectionId: string, next: boolean) => {
    setSections((prev) => prev.map((section) => (section.id === sectionId ? { ...section, is_enabled: next } : section)));
    runSave(async () => {
      const res = await fetch(`/api/wedding-sites/sections/${sectionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_enabled: next }),
      });
      await assertOk(res, 'Section visibility save failed');
    });
  };

  const handleReorderSections = (next: WeddingSiteSection[]) => {
    if (!site) return;
    const reindexed = next.map((section, index) => ({ ...section, sort_order: (index + 1) * 10 }));
    setSections(reindexed);
    runSave(async () => {
      const res = await fetch(`/api/wedding-sites/${site.id}/sections/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: reindexed.map((section) => section.id) }),
      });
      await assertOk(res, 'Section reorder failed');
    });
  };

  const handleUploadCover = async (file: File) => {
    if (!registry?.id) {
      showToast('Maak eerst jullie registry aan.');
      return null;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('coupleId', registry.id);

    const res = await fetch('/api/upload-image', {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      showToast('Upload mislukt.');
      return null;
    }
    const data = await res.json();
    return data.publicUrl as string | null;
  };

  const websiteUrl = useMemo(() => {
    if (!registry?.slug) return '';
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/${registry.slug}`;
  }, [registry?.slug]);

  const handlePreview = () => {
    const slug = registry?.slug;
    if (!site || !slug) return;
    router.push(`/${slug}?preview=true`);
  };

  const previewTheme: WeddingSiteTheme | null = themeDraft && site
    ? {
        site_id: site.id,
        preset: themeDraft.preset,
        colors: themeDraft.colors,
        fonts: themeDraft.fonts,
        layout: themeDraft.layout,
        updated_at: new Date().toISOString(),
      }
    : null;

  const statusLabel = saveStatus === 'saving'
    ? 'Opslaan...'
    : saveStatus === 'saved'
      ? 'Alles opgeslagen'
      : saveStatus === 'error'
        ? 'Opslaan mislukt'
        : 'Auto-save actief';

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-gray-600">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!site || !themeDraft) {
    return (
      <div className="mx-auto max-w-xl px-6 py-12 text-center text-gray-600">
        {loadError ?? 'Kon de wedding website niet laden.'}
      </div>
    );
  }

  const selectedSectionLabel = selectedSection?.type ? sectionLabelMap[selectedSection.type] ?? selectedSection.type : null;
  const previewAlign = 'items-center justify-center';
  const frameSize = device === 'mobile'
    ? 'h-full max-h-[860px] w-[390px] max-w-full'
    : 'h-full max-h-[860px] w-full max-w-[1600px]';

  return (
    <div className="bg-[#F6F4F1] h-[calc(100vh-4rem)] overflow-hidden w-full">
      <div className="flex h-full min-h-0 w-full">
        <WebsiteBuilderSidebar
          activeTab={activeTab}
          onTabChange={handleTabChange}
          designContent={(
            <div className="space-y-8">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <Paintbrush className="h-4 w-4" /> Theme presets
                </div>
                <div className="grid gap-3">
                  {(Object.values(WEDDING_THEME_PRESETS) as ThemeDraft[]).map((preset) => (
                    <button
                      key={preset.preset}
                      type="button"
                      onClick={() => updateTheme(preset)}
                      className={`rounded-2xl border px-4 py-3 text-left transition ${
                        themeDraft.preset === preset.preset ? 'border-gray-900 shadow-sm' : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold capitalize text-gray-900">{preset.preset}</span>
                        <div className="flex items-center gap-1">
                          <span className="h-3 w-3 rounded-full" style={{ background: preset.colors.primary }} />
                          <span className="h-3 w-3 rounded-full" style={{ background: preset.colors.background }} />
                          <span className="h-3 w-3 rounded-full" style={{ background: preset.colors.text }} />
                        </div>
                      </div>
                      <div className="mt-2 text-xs text-gray-500">{preset.layout.pageWidth === 'full' ? 'Volle breedte' : 'Contained'} • {preset.layout.sectionSpacing.toUpperCase()}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <Paintbrush className="h-4 w-4" /> Kleuren
                </div>
                <div className="space-y-4">
                  <div>
                    <Label>Primary</Label>
                    <ColorPicker value={themeDraft.colors.primary} onChange={(hex) => updateThemeColors({ primary: hex })} hidePreview />
                  </div>
                  <div>
                    <Label>Background</Label>
                    <ColorPicker value={themeDraft.colors.background} onChange={(hex) => updateThemeColors({ background: hex })} hidePreview />
                  </div>
                  <div>
                    <Label>Text</Label>
                    <ColorPicker value={themeDraft.colors.text} onChange={(hex) => updateThemeColors({ text: hex })} hidePreview />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <Layout className="h-4 w-4" /> Typografie
                </div>
                <div className="space-y-3">
                  <div className="space-y-2">
                    <Label>Heading font</Label>
                    <select
                      className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
                      value={themeDraft.fonts.heading}
                      onChange={(event) => updateThemeFonts({ heading: event.target.value })}
                    >
                      {FONT_OPTIONS.map((font) => (
                        <option key={font.id} value={font.id}>{font.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label>Body font</Label>
                    <select
                      className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
                      value={themeDraft.fonts.body}
                      onChange={(event) => updateThemeFonts({ body: event.target.value })}
                    >
                      {FONT_OPTIONS.map((font) => (
                        <option key={font.id} value={font.id}>{font.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="text-sm font-semibold text-gray-900">Layout</div>
                <div className="grid gap-2">
                  <Label>Pagina breedte</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['contained', 'full'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => updateThemeLayout({ pageWidth: opt })}
                        className={`rounded-full border px-3 py-2 text-xs font-semibold ${
                          themeDraft.layout.pageWidth === opt ? 'border-gray-900 bg-gray-50' : 'border-gray-200'
                        }`}
                      >
                        {opt === 'full' ? 'Vol' : 'Contained'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label>Section spacing</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['sm', 'md', 'lg'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => updateThemeLayout({ sectionSpacing: opt })}
                        className={`rounded-full border px-3 py-2 text-xs font-semibold ${
                          themeDraft.layout.sectionSpacing === opt ? 'border-gray-900 bg-gray-50' : 'border-gray-200'
                        }`}
                      >
                        {opt.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
          contentContent={(
            <div className="space-y-6">
              {selectedSection ? (
                <div className="space-y-5">
                  <button
                    type="button"
                    onClick={() => updateQuery({ section: null })}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-gray-600 transition hover:text-gray-900"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Secties
                  </button>
                  <div className="space-y-1">
                    <div className="text-lg font-semibold text-gray-900">{selectedSectionLabel ?? 'Inhoud'}</div>
                    {selectedSection.type === 'announcement' ? (
                      <div className="text-sm text-gray-500">
                        Deel een belangrijk bericht, of het nu feestelijk of serieus is.
                      </div>
                    ) : null}
                  </div>
                  <SectionEditor
                    section={selectedSection}
                    registry={registry}
                    onChangeContent={handleSectionContentChange}
                    onUploadCover={handleUploadCover}
                  />
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-sm font-semibold text-gray-900">
                    <span>Secties</span>
                    <span className="text-xs font-medium text-gray-500">Sleep om te ordenen</span>
                  </div>
                  <SectionList
                    sections={sections}
                    selectedId={selectedSectionId ?? undefined}
                    onSelect={handleSectionSelect}
                    onReorder={handleReorderSections}
                    onToggleEnabled={handleToggleSection}
                  />
                </>
              )}
            </div>
          )}
        />

        <div className="flex-1 min-w-0 bg-[#F9F9FB] flex flex-col overflow-hidden">
          <div className="shrink-0 px-8 pt-5 pb-4">
            <PreviewControls
              device={device}
              visibility={site.visibility}
              statusLabel={statusLabel}
              hasPassword={site.requiresPassword ?? Boolean(site.password_hash)}
              onDeviceChange={handleDeviceChange}
              onOpenVisibility={() => setShowVisibilityModal(true)}
              onOpenPassword={() => setShowPasswordModal(true)}
              onShare={() => setShowShareModal(true)}
              onPreview={handlePreview}
            />
          </div>
          <div className={`flex flex-1 min-h-0 px-6 pt-4 pb-12 ${previewAlign} overflow-hidden`}>
            <div className={`flex min-h-0 ${frameSize} flex-col`}>
              <div className="flex min-h-0 w-full flex-col overflow-hidden rounded-[28px] border border-gray-200 bg-white shadow-[0_35px_80px_-42px_rgba(0,0,0,0.2)]">
                <div className="flex items-center gap-3 border-b border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-500 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-red-300" />
                    <span className="h-3 w-3 rounded-full bg-yellow-300" />
                    <span className="h-3 w-3 rounded-full bg-green-300" />
                  </div>
                  <div className="flex-1 flex justify-center">
                    <div className="w-full max-w-[520px] truncate rounded-full border border-gray-200 bg-white px-4 py-1 text-[11px] text-gray-500">
                      {websiteUrl || 'trouly.nl/jullie-url'}
                    </div>
                  </div>
                  <span className="text-[11px] text-gray-500">Voorbeeld</span>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
                  <WebsiteRenderer
                    site={site}
                    theme={previewTheme}
                    sections={sections}
                    registry={registry}
                    interactive
                    selectedSectionId={selectedSectionId}
                    onSelectSection={handleSectionSelect}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {site ? (
        <>
          <WebsiteVisibilityModal
            open={showVisibilityModal}
            onOpenChange={setShowVisibilityModal}
            site={site}
            initialVisibility={site.visibility}
            onSaved={(next) => setSite(next)}
            onShowToast={showToast}
          />
          <WebsitePasswordModal
            open={showPasswordModal}
            onOpenChange={setShowPasswordModal}
            site={site}
            onSiteUpdated={(next) => setSite(next)}
            onShowToast={showToast}
          />
          <WebsiteShareModal
            open={showShareModal}
            onOpenChange={setShowShareModal}
            url={websiteUrl}
            onShowToast={showToast}
          />
        </>
      ) : null}

      <Toast message={toast.message} isVisible={toast.isVisible} onClose={hideToast} />
    </div>
  );
}
