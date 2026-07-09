import type { Json } from '@/types';
import type { WeddingSiteSectionType } from '@/types/wedding-site';

export type WeddingSectionDefinition = {
  type: WeddingSiteSectionType;
  label: string;
  sortOrder: number;
  defaultEnabled: boolean;
  defaultContent: Record<string, Json>;
};

export const WEDDING_SECTION_DEFINITIONS: WeddingSectionDefinition[] = [
  {
    type: 'announcement',
    label: 'Aankondiging',
    sortOrder: 10,
    defaultEnabled: false,
    defaultContent: {
      headline: 'Tijdige aankomst',
      message: 'De ceremonie start om 14:00 uur. Kom graag 20 minuten eerder zodat iedereen rustig kan plaatsnemen.',
    },
  },
  {
    type: 'welcome',
    label: 'Welkom',
    sortOrder: 20,
    defaultEnabled: true,
    defaultContent: {
      names: '',
      date: '',
      isMultiDay: false,
      endDate: '',
      dateFormat: 'default',
      location: '',
      intro: 'We kunnen niet wachten om dit moment met jullie te delen.',
      ctaLabel: 'Bekijk onze cadeaulijst',
      coverImageUrl: '',
      showImage: true,
    },
  },
  {
    type: 'story',
    label: 'Ons verhaal',
    sortOrder: 30,
    defaultEnabled: true,
    defaultContent: { title: 'Ons verhaal', body: '' },
  },
  {
    type: 'schedule',
    label: 'Planning',
    sortOrder: 40,
    defaultEnabled: false,
    defaultContent: { title: 'Planning', days: [] },
  },
  {
    type: 'travel',
    label: 'Reis',
    sortOrder: 50,
    defaultEnabled: false,
    defaultContent: { title: 'Reisinformatie', body: '' },
  },
  {
    type: 'registry',
    label: 'Cadeaulijst',
    sortOrder: 60,
    defaultEnabled: true,
    defaultContent: {
      title: 'Cadeaulijst',
      intro: '',
      mode: 'embed',
      linkLabel: 'Bekijk onze cadeaulijst',
    },
  },
  {
    type: 'faq',
    label: 'FAQ',
    sortOrder: 70,
    defaultEnabled: false,
    defaultContent: { title: 'FAQ', items: [] },
  },
];

export type WeddingThemePreset = 'classic' | 'modern' | 'editorial';

export type WeddingThemeConfig = {
  preset: WeddingThemePreset;
  colors: {
    primary: string;
    background: string;
    text: string;
    muted: string;
  };
  fonts: {
    heading: string;
    body: string;
  };
  layout: {
    pageWidth: 'contained' | 'full';
    sectionSpacing: 'sm' | 'md' | 'lg';
  };
};

export const WEDDING_THEME_PRESETS: Record<WeddingThemePreset, WeddingThemeConfig> = {
  classic: {
    preset: 'classic',
    colors: {
      primary: '#7B4A3A',
      background: '#F8F4EF',
      text: '#2B221F',
      muted: '#C8B9AE',
    },
    fonts: {
      heading: 'cormorant',
      body: 'workSans',
    },
    layout: {
      pageWidth: 'contained',
      sectionSpacing: 'md',
    },
  },
  modern: {
    preset: 'modern',
    colors: {
      primary: '#1F2933',
      background: '#F5F7F8',
      text: '#1C1B1A',
      muted: '#B7BFC6',
    },
    fonts: {
      heading: 'dmSerifDisplay',
      body: 'dmSans',
    },
    layout: {
      pageWidth: 'full',
      sectionSpacing: 'md',
    },
  },
  editorial: {
    preset: 'editorial',
    colors: {
      primary: '#14110F',
      background: '#FCF9F4',
      text: '#2C2622',
      muted: '#CFC5BC',
    },
    fonts: {
      heading: 'abril',
      body: 'sourceSans3',
    },
    layout: {
      pageWidth: 'contained',
      sectionSpacing: 'lg',
    },
  },
};

export const DEFAULT_WEDDING_THEME = WEDDING_THEME_PRESETS.classic;
