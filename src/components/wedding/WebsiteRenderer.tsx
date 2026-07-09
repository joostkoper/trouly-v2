'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { GiftGrid } from '@/components/gifts/gift-grid';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { createSupabaseClient } from '@/lib/supabase';
import { getFontById } from '@/lib/fonts';
import { coerceWeddingDateFormat, formatWeddingDate, formatWeddingDateRange } from '@/lib/wedding-site-date';
import { DEFAULT_WEDDING_THEME, WEDDING_THEME_PRESETS, type WeddingThemePreset } from '@/lib/wedding-site-defaults';
import type { Gift } from '@/types';
import type { WeddingSite, WeddingSiteSection, WeddingSiteTheme, WeddingWelcomeContent } from '@/types/wedding-site';

const SECTION_ANIM = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
  viewport: { once: true, amount: 0.2 },
} as const;

const getString = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback);
const getArray = <T,>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
const getBool = (value: unknown, fallback = false) => (typeof value === 'boolean' ? value : fallback);

const resolvePreset = (theme?: WeddingSiteTheme | null) => {
  const preset = (theme?.preset as WeddingThemePreset) || DEFAULT_WEDDING_THEME.preset;
  return WEDDING_THEME_PRESETS[preset] ?? DEFAULT_WEDDING_THEME;
};

const resolveTheme = (theme?: WeddingSiteTheme | null) => {
  const base = resolvePreset(theme);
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

function RegistryEmbed({ registryId, registrySlug, headingClassName }: { registryId?: string | null; registrySlug?: string | null; headingClassName: string }) {
  const supabase = useMemo(() => createSupabaseClient(), []);
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!registryId) return;
    let canceled = false;
    const load = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('gifts')
        .select('*')
        .eq('registry_id', registryId)
        .order('created_at', { ascending: false })
        .returns<Gift[]>();
      if (!canceled) {
        if (!error) {
          const visible = (data ?? []).filter((gift) => !gift.is_hidden);
          setGifts(visible.slice(0, 6));
        }
        setLoading(false);
      }
    };
    load();
    return () => {
      canceled = true;
    };
  }, [registryId, supabase]);

  if (!registryId) {
    return (
      <div className="rounded-2xl border border-dashed border-gray-300 bg-white/80 px-6 py-8 text-sm text-gray-600">
        Voeg eerst cadeaus toe aan jullie Trouly-lijst om deze sectie te vullen.
      </div>
    );
  }

  if (loading) {
    return <div className="text-sm text-gray-600">Laden van de cadeaulijst...</div>;
  }

  if (gifts.length === 0) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white/80 px-6 py-8 text-sm text-gray-600">
        Nog geen cadeaus toegevoegd. Voeg cadeaus toe in jullie dashboard.
      </div>
    );
  }

  const registryUrl = registrySlug ? `/${registrySlug}/cadeaulijst` : null;

  return (
    <div className="space-y-6">
      <GiftGrid gifts={gifts} isOwner={false} showClaimButton={false} wrapWithContainer={false} titleClassName={headingClassName} />
      {registryUrl ? (
        <div className="flex justify-center">
          <Link
            href={registryUrl}
            className="rounded-full border border-gray-200 bg-white px-5 py-2 text-sm font-semibold text-gray-800 transition hover:border-gray-300 hover:bg-gray-50"
          >
            Bekijk de volledige cadeaulijst
          </Link>
        </div>
      ) : null}
    </div>
  );
}

export function WebsiteRenderer({
  site,
  theme,
  sections,
  registry,
  interactive = false,
  selectedSectionId,
  onSelectSection,
}: {
  site: WeddingSite;
  theme: WeddingSiteTheme | null;
  sections: WeddingSiteSection[];
  registry?: {
    id: string;
    slug?: string | null;
    partner1_name?: string | null;
    partner2_name?: string | null;
    wedding_date?: string | null;
    cover_image_url?: string | null;
  } | null;
  interactive?: boolean;
  selectedSectionId?: string | null;
  onSelectSection?: (sectionId: string) => void;
}) {
  const effective = useMemo(() => resolveTheme(theme), [theme]);
  const headingFont = getFontById(effective.fonts.heading);
  const bodyFont = getFontById(effective.fonts.body);

  const enabledSections = useMemo(
    () => [...sections].filter((section) => section.is_enabled).sort((a, b) => a.sort_order - b.sort_order),
    [sections]
  );

  const spacingClasses: Record<typeof effective.layout.sectionSpacing, string> = {
    sm: 'py-10',
    md: 'py-16',
    lg: 'py-24',
  };

  const pagePadding = 'px-6 lg:px-12';
  const contentContainer = effective.layout.pageWidth === 'full'
    ? `mx-auto w-full ${pagePadding}`
    : `mx-auto w-full max-w-screen-2xl ${pagePadding}`;

  const registryAnchor = 'registry-section';

  const registryUrl = registry?.slug ? `/${registry.slug}/cadeaulijst` : null;
  const registrySectionEnabled = enabledSections.some((section) => section.type === 'registry');
  const isInteractive = interactive && typeof onSelectSection === 'function';

  const handleSectionClick = (sectionId: string) => (event: MouseEvent<HTMLDivElement>) => {
    if (!isInteractive) return;
    const target = event.target as HTMLElement | null;
    if (target && target.closest('a,button,input,textarea,select,label,[data-no-select]')) {
      return;
    }
    onSelectSection?.(sectionId);
  };

  const SectionShell = ({
    section,
    children,
    disableBorder = false,
  }: {
    section: WeddingSiteSection;
    children: ReactNode;
    disableBorder?: boolean;
  }) => {
    const selected = isInteractive && selectedSectionId === section.id;
    const isAnnouncement = section.type === 'announcement';
    const insetClass = section.type === 'story' ? 'before:inset-[2px]' : 'before:inset-[4px]';
    const borderZ = isAnnouncement ? 'before:z-20' : 'before:z-0';
    const borderBase = disableBorder
      ? ''
      : `before:pointer-events-none before:absolute ${insetClass} before:rounded-none before:border-2 before:border-transparent before:content-[''] before:transition ${borderZ}`;
    const selectedBorder = disableBorder
      ? ''
      : selected
        ? isAnnouncement
          ? 'before:border-gray-100'
          : 'before:border-[var(--wedding-primary)]/60'
        : '';
    const hoverBorder = disableBorder
      ? ''
      : isInteractive
        ? isAnnouncement
          ? 'hover:before:border-gray-100'
          : 'hover:before:border-[var(--wedding-primary)]/30'
        : '';
    return (
      <div
        data-section-id={section.id}
        data-section-type={section.type}
        onClick={handleSectionClick(section.id)}
        className={`relative transition ${isInteractive ? 'cursor-pointer group' : ''} ${borderBase} ${selectedBorder} ${hoverBorder}`}
      >
        <div className="relative z-10">{children}</div>
      </div>
    );
  };

  const renderAnnouncement = (content: Record<string, unknown>) => {
    const headline = getString(content.headline, '').trim();
    const hasMessage = Object.prototype.hasOwnProperty.call(content, 'message');
    const messageSource = hasMessage ? content.message : content.text;
    const message = getString(messageSource, '').trim();
    return (
      <div className="w-full bg-[var(--wedding-primary)] text-white">
        <div className={`${contentContainer} py-3 text-sm`}>
          {headline ? <div className="font-semibold">{headline}</div> : null}
          {message ? <div className={headline ? 'mt-3' : undefined}>{message}</div> : null}
        </div>
      </div>
    );
  };

  const renderWelcome = (
    content: Record<string, unknown>,
    options?: { selected?: boolean; interactive?: boolean; spacingClass?: string; nextSectionExists?: boolean }
  ) => {
    const welcomeContent = content as WeddingWelcomeContent;
    const names = getString(welcomeContent.names, '').trim()
      || [registry?.partner1_name, registry?.partner2_name].filter(Boolean).join(' & ')
      || 'Jullie Namen';
    const startDate = getString(welcomeContent.date, '').trim() || (registry?.wedding_date ?? '');
    const endDate = getString(welcomeContent.endDate, '').trim();
    const dateFormat = coerceWeddingDateFormat(getString(welcomeContent.dateFormat, 'default'));
    const isMultiDay = getBool(welcomeContent.isMultiDay, false);
    const date = isMultiDay && endDate
      ? formatWeddingDateRange(startDate, endDate, dateFormat)
      : startDate
        ? formatWeddingDate(startDate, dateFormat)
        : '';
    const location = getString(welcomeContent.location, '').trim();
    const intro = getString(welcomeContent.intro, '').trim();
    const ctaLabel = getString(welcomeContent.ctaLabel, 'Bekijk onze cadeaulijst');
    const coverImageUrl = getString(welcomeContent.coverImageUrl, '') || registry?.cover_image_url || '';
    const showImage = getBool(welcomeContent.showImage, true);
    const showImageBlock = showImage && Boolean(coverImageUrl);
    const metaLine = [date, location].filter(Boolean).join(' • ');
    const showCta = registrySectionEnabled || Boolean(registryUrl);

    const handleCtaClick = (event: MouseEvent<HTMLAnchorElement>) => {
      if (!registrySectionEnabled) return;
      event.preventDefault();
      const target = document.getElementById(registryAnchor);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    const showHover = options?.interactive;
    const isSelected = Boolean(options?.selected);
    const removeBottomSpacing = Boolean(options?.nextSectionExists && showImageBlock);
    const spacingOverrides = `${options?.spacingClass ?? ''} ${removeBottomSpacing ? 'pb-0' : ''}`.trim();
    const sectionSpacing = `${spacingClasses[effective.layout.sectionSpacing]} ${spacingOverrides}`.trim();
    return (
      <motion.section {...SECTION_ANIM} className={`${sectionSpacing} w-full`}>
        <div className="w-full overflow-hidden border border-white/60 bg-[var(--wedding-bg)] shadow-[0_24px_80px_rgba(31,24,20,0.12)]">
          <div
            className={`relative w-full py-14 before:pointer-events-none before:absolute before:inset-[4px] before:rounded-none before:border-2 before:border-transparent before:content-[''] before:transition ${
              isSelected ? 'before:border-[var(--wedding-primary)]/60' : ''
            } ${showHover ? 'group-hover:before:border-[var(--wedding-primary)]/30' : ''}`}
          >
            <div className={contentContainer}>
              <div className="text-xs uppercase tracking-[0.3em] text-[var(--wedding-muted)]">We gaan trouwen</div>
              <h1 className={`${headingFont?.className ?? ''} mt-5 text-4xl sm:text-5xl lg:text-6xl font-semibold leading-tight text-[var(--wedding-text)]`}>{names}</h1>
              {metaLine && (
                <div className="mt-4 text-sm text-[var(--wedding-text)]/70">{metaLine}</div>
              )}
              {intro && (
                <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[var(--wedding-text)]/80 sm:text-xl">{intro}</p>
              )}
              {showCta && (
                <a
                  href={registrySectionEnabled ? `#${registryAnchor}` : registryUrl ?? '#'}
                  onClick={handleCtaClick}
                  className="mt-8 inline-flex w-fit items-center justify-center rounded-full bg-[var(--wedding-primary)] px-6 py-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
                  data-no-select
                >
                  {ctaLabel}
                </a>
              )}
            </div>
          </div>
          {showImageBlock && (
            <div className="relative h-[70vh] min-h-[420px] w-full overflow-hidden lg:h-[80vh] lg:min-h-[520px]">
              <Image
                src={coverImageUrl}
                alt={names}
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 80vw"
                priority
              />
            </div>
          )}
        </div>
      </motion.section>
    );
  };

  const renderStory = (content: Record<string, unknown>, spacingClass?: string) => {
    const title = getString(content.title, 'Ons verhaal');
    const body = getString(content.body, '').trim();
    const sectionSpacing = `${spacingClasses[effective.layout.sectionSpacing]} ${spacingClass ?? ''}`.trim();
    return (
      <motion.section {...SECTION_ANIM} className={`${sectionSpacing} w-full`}>
        <div className={`${contentContainer} grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]`}>
          <div>
            <div className="text-xs uppercase tracking-[0.3em] text-[var(--wedding-muted)]">Ons verhaal</div>
            <h2 className={`${headingFont?.className ?? ''} mt-4 text-3xl sm:text-4xl font-semibold text-[var(--wedding-text)]`}>{title}</h2>
          </div>
          <div className="rounded-3xl border border-white/60 bg-white/80 p-8 text-sm leading-relaxed text-gray-700 shadow-[0_16px_60px_rgba(31,24,20,0.08)]">
            {body || 'Schrijf hier jullie verhaal om gasten mee te nemen in jullie reis samen.'}
          </div>
        </div>
      </motion.section>
    );
  };

  const renderSchedule = (content: Record<string, unknown>, spacingClass?: string) => {
    const title = getString(content.title, 'Planning');
    const days = getArray<Record<string, unknown>>(content.days);
    const sectionSpacing = `${spacingClasses[effective.layout.sectionSpacing]} ${spacingClass ?? ''}`.trim();
    return (
      <motion.section {...SECTION_ANIM} className={`${sectionSpacing} w-full`}>
        <div className={`${contentContainer} flex flex-col gap-6`}>
          <div>
            <div className="text-xs uppercase tracking-[0.3em] text-[var(--wedding-muted)]">Planning</div>
            <h2 className={`${headingFont?.className ?? ''} mt-3 text-3xl font-semibold text-[var(--wedding-text)]`}>{title}</h2>
          </div>
          {days.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white/70 px-6 py-8 text-sm text-gray-600">
              Voeg dagen en momenten toe om jullie planning te delen.
            </div>
          ) : (
            <div className="grid gap-6">
              {days.map((day, index) => {
                const label = getString(day.label, `Dag ${index + 1}`);
                const date = getString(day.date, '');
                const moments = getArray<Record<string, unknown>>(day.moments);
                return (
                  <div key={`${label}-${index}`} className="rounded-3xl border border-white/60 bg-white/85 p-6 shadow-[0_16px_50px_rgba(31,24,20,0.08)]">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className={`${headingFont?.className ?? ''} text-xl font-semibold text-gray-900`}>{label}</h3>
                      {date && <span className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600">{date}</span>}
                    </div>
                    {moments.length === 0 ? (
                      <p className="mt-3 text-sm text-gray-600">Voeg momenten toe voor deze dag.</p>
                    ) : (
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        {moments.map((moment, momentIndex) => (
                          <div key={`${label}-${momentIndex}`} className="rounded-2xl border border-gray-100 bg-white p-4">
                            <div className="text-xs uppercase tracking-[0.2em] text-gray-400">{getString(moment.time, '')}</div>
                            <div className="mt-1 text-sm font-semibold text-gray-900">{getString(moment.title, 'Moment')}</div>
                            {getString(moment.description, '') && (
                              <p className="mt-2 text-xs text-gray-600">{getString(moment.description, '')}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.section>
    );
  };

  const renderFaq = (content: Record<string, unknown>, spacingClass?: string) => {
    const title = getString(content.title, 'FAQ');
    const items = getArray<Record<string, unknown>>(content.items);
    const sectionSpacing = `${spacingClasses[effective.layout.sectionSpacing]} ${spacingClass ?? ''}`.trim();
    return (
      <motion.section {...SECTION_ANIM} className={`${sectionSpacing} w-full`}>
        <div className={`${contentContainer} flex flex-col gap-6`}>
          <div>
            <div className="text-xs uppercase tracking-[0.3em] text-[var(--wedding-muted)]">FAQ</div>
            <h2 className={`${headingFont?.className ?? ''} mt-3 text-3xl font-semibold text-[var(--wedding-text)]`}>{title}</h2>
          </div>
          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white/70 px-6 py-8 text-sm text-gray-600">
              Voeg vragen toe die jullie gasten vaak stellen.
            </div>
          ) : (
            <Accordion className="bg-white/85">
              {items.map((item, index) => (
                <AccordionItem key={`${title}-${index}`} value={`${title}-${index}`}>
                  <AccordionTrigger>{getString(item.question, 'Vraag')}</AccordionTrigger>
                  <AccordionContent>{getString(item.answer, 'Antwoord')}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          )}
        </div>
      </motion.section>
    );
  };

  const renderRegistry = (content: Record<string, unknown>, spacingClass?: string) => {
    const title = getString(content.title, 'Cadeaulijst');
    const intro = getString(content.intro, '').trim();
    const mode = getString(content.mode, 'embed');
    const linkLabel = getString(content.linkLabel, 'Bekijk onze cadeaulijst');
    const sectionSpacing = `${spacingClasses[effective.layout.sectionSpacing]} ${spacingClass ?? ''}`.trim();

    return (
      <motion.section id={registryAnchor} {...SECTION_ANIM} className={`${sectionSpacing} w-full`}>
        <div className={`${contentContainer} flex flex-col gap-6`}>
          <div>
            <div className="text-xs uppercase tracking-[0.3em] text-[var(--wedding-muted)]">Cadeaulijst</div>
            <h2 className={`${headingFont?.className ?? ''} mt-3 text-3xl font-semibold text-[var(--wedding-text)]`}>{title}</h2>
            {intro && <p className="mt-2 text-sm text-gray-600 max-w-2xl">{intro}</p>}
          </div>
          {mode === 'link' ? (
            <div className="rounded-2xl border border-gray-200 bg-white/85 px-6 py-8">
              <p className="text-sm text-gray-600">Klik om onze Trouly-cadeaulijst te bekijken.</p>
              {registryUrl && (
                <Link
                  href={registryUrl}
                  className="mt-5 inline-flex items-center rounded-full bg-[var(--wedding-primary)] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
                >
                  {linkLabel}
                </Link>
              )}
            </div>
          ) : (
            <RegistryEmbed registryId={registry?.id} registrySlug={registry?.slug} headingClassName={headingFont?.className ?? ''} />
          )}
        </div>
      </motion.section>
    );
  };

  const renderTravel = (spacingClass?: string) => {
    const sectionSpacing = `${spacingClasses[effective.layout.sectionSpacing]} ${spacingClass ?? ''}`.trim();
    return (
      <motion.section {...SECTION_ANIM} className={`${sectionSpacing} w-full`}>
        <div className={contentContainer}>
          <div className="rounded-3xl border border-dashed border-gray-300 bg-white/70 px-6 py-10">
            <div className="text-xs uppercase tracking-[0.3em] text-gray-400">Reis</div>
            <h2 className={`${headingFont?.className ?? ''} mt-3 text-2xl font-semibold text-gray-900`}>Reis & verblijf</h2>
            <p className="mt-3 text-sm text-gray-600">Deze sectie is binnenkort beschikbaar. Voeg alvast jullie tips toe in de editor.</p>
          </div>
        </div>
      </motion.section>
    );
  };

  return (
    <main
      className={`relative min-h-screen w-full bg-[var(--wedding-bg)] text-[var(--wedding-text)] ${bodyFont?.className ?? ''}`}
      style={{
        ['--wedding-primary' as string]: effective.colors.primary,
        ['--wedding-text' as string]: effective.colors.text,
        ['--wedding-bg' as string]: effective.colors.background,
        ['--wedding-muted' as string]: effective.colors.muted,
      }}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 left-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,_rgba(123,74,58,0.35)_0%,_rgba(123,74,58,0)_70%)]" />
        <div className="absolute top-32 right-0 h-96 w-96 rounded-full bg-[radial-gradient(circle,_rgba(0,0,0,0.08)_0%,_rgba(0,0,0,0)_70%)]" />
        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-[radial-gradient(circle,_rgba(200,185,174,0.4)_0%,_rgba(200,185,174,0)_70%)]" />
      </div>

      <div className="relative z-10">
        {enabledSections.map((section, index) => {
          const content = (section.content ?? {}) as Record<string, unknown>;
          const previous = index > 0 ? enabledSections[index - 1] : null;
          const next = index < enabledSections.length - 1 ? enabledSections[index + 1] : null;
          const removeWelcomeTopSpacing = section.type === 'welcome' && previous?.type === 'announcement';
          let body: React.ReactNode = null;
          switch (section.type) {
            case 'announcement':
              body = renderAnnouncement(content);
              break;
            case 'welcome': {
              const welcomeSpacing: string[] = [];
              if (removeWelcomeTopSpacing) welcomeSpacing.push('pt-0');
              body = renderWelcome(content, {
                selected: isInteractive && selectedSectionId === section.id,
                interactive: isInteractive,
                spacingClass: welcomeSpacing.length ? welcomeSpacing.join(' ') : undefined,
                nextSectionExists: Boolean(next),
              });
              break;
            }
            case 'story':
              body = renderStory(content);
              break;
            case 'schedule':
              body = renderSchedule(content);
              break;
            case 'faq':
              body = renderFaq(content);
              break;
            case 'registry':
              body = renderRegistry(content);
              break;
            case 'travel':
              body = renderTravel();
              break;
            default:
              body = null;
          }

          if (!body) return null;

          return (
            <SectionShell key={section.id} section={section} disableBorder={section.type === 'welcome'}>
              {body}
            </SectionShell>
          );
        })}

        <footer className="border-t border-white/60 pb-10 pt-12">
          <div className={`${contentContainer} flex flex-col gap-3 text-sm text-gray-600 sm:flex-row sm:items-center sm:justify-between`}>
            <span>Met liefde gemaakt voor jullie dag.</span>
            {registryUrl && (
              <Link href={registryUrl} className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-gray-500">
                Cadeaulijst bekijken
              </Link>
            )}
          </div>
        </footer>
      </div>
    </main>
  );
}
