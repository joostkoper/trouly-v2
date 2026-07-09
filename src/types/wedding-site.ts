import type { Json } from '@/types';

export type WeddingSiteVisibility = 'private' | 'public';

export type WeddingSite = {
  id: string;
  owner_user_id: string;
  registry_id?: string | null;
  slug: string;
  title?: string | null;
  visibility: WeddingSiteVisibility;
  published_at?: string | null;
  password_hash?: string | null;
  requiresPassword?: boolean;
  created_at: string;
  updated_at: string;
};

export type WeddingSiteTheme = {
  site_id: string;
  preset: string;
  colors: Record<string, Json>;
  fonts: Record<string, Json>;
  layout: Record<string, Json>;
  updated_at: string;
};

export type WeddingSiteSectionType = 'announcement' | 'welcome' | 'story' | 'schedule' | 'travel' | 'registry' | 'faq';

export type WeddingSiteSection = {
  id: string;
  site_id: string;
  type: WeddingSiteSectionType;
  sort_order: number;
  is_enabled: boolean;
  content: Record<string, Json>;
  created_at: string;
  updated_at: string;
};

export type WeddingDateFormat = 'default' | 'short' | 'numeric';

export type WeddingWelcomeContent = {
  names?: string;
  date?: string;
  isMultiDay?: boolean;
  endDate?: string;
  dateFormat?: WeddingDateFormat;
  location?: string;
  intro?: string;
  ctaLabel?: string;
  coverImageUrl?: string;
  showImage?: boolean;
};
