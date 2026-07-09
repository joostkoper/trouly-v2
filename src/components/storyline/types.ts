export type StoryViewMode = 'story' | 'list';

export interface StoryStop {
  id: string;
  title: string;
  description: string;
  image_url: string;
  // Optional video support (if provided, video takes precedence as media)
  video_url?: string;
  price?: number | null;
  order: number;
}
