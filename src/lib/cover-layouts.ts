export type CoverBaseLayout = 'classic' | 'panel' | 'glass';
export type CoverHPos = 'left' | 'center' | 'right';
export type CoverVPos = 'high' | 'middle' | 'low';
export type CoverTAlign = 'left' | 'center' | 'right';

export const DEFAULT_COVER_BASE: CoverBaseLayout = 'panel';
export const DEFAULT_COVER_HPOS: CoverHPos = 'left';
export const DEFAULT_COVER_VPOS: CoverVPos = 'middle';
export const DEFAULT_COVER_TALIGN: CoverTAlign = 'left';

export interface CoverBaseMeta {
  id: CoverBaseLayout;
  label: string;
  description: string;
}

export const COVER_BASE_OPTIONS: CoverBaseMeta[] = [
  { id: 'classic', label: 'Klassiek', description: 'Hero met subtiele gradient, perfecte balans.' },
  { id: 'panel', label: 'Paneel', description: 'Semi-transparant paneel voor extra leesbaarheid.' },
  { id: 'glass', label: 'Glas', description: 'Glassmorphism kaart, modern en premium.' },
];

export interface CoverLayoutStyles {
  // Image `object-position` class
  imagePosition: string;
  // Gradient overlay class to enhance readability
  gradientClass: string;
  // Flex alignment for the overlay content container
  justify: string; // legacy; kept for compatibility (not used for vpos)
  items: string;   // items-start|center|end derived from hpos
  // Text alignment
  textAlign: string; // text-left|center|right
  // Width constraint for content block
  contentMaxWidth: string; // e.g. max-w-md md:max-w-3xl
  // Additional card styles (for glass layout, etc.)
  contentBoxClass?: string;
  // Additional padding or spacing for content box
  contentBoxPadding?: string;
}

export function getCoverLayoutStyles(base?: string | null, hpos?: string | null, talign?: string | null): CoverLayoutStyles {
  const b = (base as CoverBaseLayout) || DEFAULT_COVER_BASE;
  const h = (hpos as CoverHPos) || DEFAULT_COVER_HPOS;
  const ta = (talign as CoverTAlign) || (h as CoverTAlign) || DEFAULT_COVER_TALIGN;

  // derive shared alignment classes
  const items = h === 'left' ? 'items-start' : h === 'right' ? 'items-end' : 'items-center';
  const textAlign = ta === 'left' ? 'text-left' : ta === 'right' ? 'text-right' : 'text-center';

  if (b === 'panel') {
    return {
      imagePosition: 'object-center',
      // Remove side-darkening gradient; rely on global overlay opacity.
      gradientClass: 'bg-transparent',
      justify: 'justify-center',
      items,
      textAlign,
      contentMaxWidth: 'max-w-lg md:max-w-xl',
      contentBoxClass: 'bg-black/30 backdrop-blur-[2px] ring-1 ring-white/10 rounded-xl',
      contentBoxPadding: 'p-5 md:p-7',
    };
  }

  if (b === 'glass') {
    return {
      imagePosition: 'object-center',
      gradientClass: 'bg-transparent',
      justify: 'justify-center',
      items,
      textAlign,
      contentMaxWidth: 'max-w-xl',
      contentBoxClass: 'bg-white/10 backdrop-blur-md ring-1 ring-white/20 rounded-2xl shadow-xl',
      contentBoxPadding: 'p-6 md:p-8',
    };
  }

  // classic
  return {
    imagePosition: 'object-center',
    gradientClass: 'bg-transparent',
    justify: 'justify-center',
    items,
    textAlign,
    contentMaxWidth: 'max-w-md md:max-w-3xl',
    // Add a bit more breathing room on small screens only
    contentBoxPadding: 'px-6 sm:px-0',
  };
}

export function defaultVPosForLayout(_base?: string | null): CoverVPos {
  // Defaults can differ per base if desired
  return DEFAULT_COVER_VPOS;
}

export function vPosToPercent(vpos?: string | null, base?: string | null): number {
  const key = (vpos as CoverVPos) || defaultVPosForLayout(base);
  switch (key) {
    case 'high':
      return 33;
    case 'low':
      return 66;
    case 'middle':
    default:
      return 50;
  }
}

// Backward compatibility: map legacy 6-layout id to new (base,hpos,vpos)
export function mapLegacyLayout(legacy?: string | null): { base: CoverBaseLayout; hpos: CoverHPos; vpos?: CoverVPos } {
  switch (legacy) {
    case 'hero-left':
      return { base: 'classic', hpos: 'left' };
    case 'hero-right':
      return { base: 'classic', hpos: 'right' };
    case 'hero-center':
      return { base: 'classic', hpos: 'center' };
    case 'split-left':
      return { base: 'panel', hpos: 'left' };
    case 'glass-center':
      return { base: 'glass', hpos: 'center' };
    case 'bottom-center':
      return { base: 'classic', hpos: 'center', vpos: 'low' };
    default:
      return { base: DEFAULT_COVER_BASE, hpos: DEFAULT_COVER_HPOS };
  }
}

// Resolve effective layout settings from a couple-like object
type CoupleLike = {
  cover_layout_base?: string | null;
  cover_layout_hpos?: string | null;
  cover_layout_vpos?: string | null;
  cover_layout_talign?: string | null;
  cover_layout?: string | null;
};

export function resolveLayoutFromCouple(couple: CoupleLike): { base: CoverBaseLayout; hpos: CoverHPos; vpos: CoverVPos; talign: CoverTAlign } {
  const base = (couple?.cover_layout_base as CoverBaseLayout) || undefined;
  const hpos = (couple?.cover_layout_hpos as CoverHPos) || undefined;
  const vpos = (couple?.cover_layout_vpos as CoverVPos) || undefined;
  const talign = (couple?.cover_layout_talign as CoverTAlign) || undefined;

  if (base && hpos) {
    return { base, hpos, vpos: (vpos || DEFAULT_COVER_VPOS) as CoverVPos, talign: (talign || (hpos as CoverTAlign)) as CoverTAlign };
  }

  // fall back to legacy cover_layout string
  const legacy = mapLegacyLayout(couple?.cover_layout as string | undefined);
  return { base: legacy.base, hpos: legacy.hpos, vpos: (vpos || legacy.vpos || DEFAULT_COVER_VPOS) as CoverVPos, talign: (talign || legacy.hpos) as CoverTAlign };
}
