export type ColorOption = {
  id: string;
  label: string;
  hex: string;
};

// Curated swatches for quick selection (brand + neutrals + accents)
export const COLOR_OPTIONS: ColorOption[] = [
  { id: 'brand-burgundy', label: 'Burgundy', hex: '#5E3C44' },
  { id: 'white', label: 'Wit', hex: '#FFFFFF' },
  { id: 'ivory', label: 'Ivoor', hex: '#F8F6F0' },
  { id: 'charcoal', label: 'Antraciet', hex: '#374151' },
  { id: 'black', label: 'Zwart', hex: '#111111' },
  { id: 'amber', label: 'Amber', hex: '#D97706' },
  { id: 'sky', label: 'Luchtblauw', hex: '#0EA5E9' },
  { id: 'emerald', label: 'Smaragd', hex: '#10B981' },
  { id: 'pink', label: 'Roze', hex: '#EC4899' },
];

export function isValidHex(value: string): boolean {
  return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(value.trim());
}

