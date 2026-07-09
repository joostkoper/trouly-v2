import { createSupabaseClient } from '@/lib/supabase';

export interface ExampleGift {
  title: string;
  description: string;
  category: string;
  priority: 'low' | 'medium' | 'high';
  image_url: string;
  price?: number;
}

export const exampleGifts: ExampleGift[] = [
  {
    title: "Honeymoon Fund",
    description: "Help us create memories that will last a lifetime by contributing to our dream honeymoon.",
    category: "reizen",
    priority: "high",
    image_url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&h=600&fit=crop",
    price: 500
  },
  {
    title: "Resort Stay",
    description: "A relaxing getaway at a beautiful resort.",
    category: "reizen",
    priority: "medium",
    image_url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&h=600&fit=crop",
    price: 300
  },
  {
    title: "Paragliding Experience",
    description: "An unforgettable adventure soaring above the coastline.",
    category: "sport",
    priority: "medium",
    image_url: "https://images.unsplash.com/photo-1508873535684-277a3cbcc4e0?w=800&h=600&fit=crop",
    price: 150
  },
  {
    title: "Airbnb / Hotel",
    description: "A cozy place to stay during our travels.",
    category: "reizen",
    priority: "low",
    image_url: "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&h=600&fit=crop",
    price: 100
  },
  {
    title: "Wine Tasting",
    description: "Enjoying fine wines together in a beautiful vineyard.",
    category: "hobby",
    priority: "medium",
    image_url: "https://images.unsplash.com/photo-1524594154908-edd2f93308b4?w=800&h=600&fit=crop",
    price: 75
  },
  {
    title: "Couple's Spa",
    description: "Relaxation and wellness with a spa treatment for two.",
    category: "sport",
    priority: "medium",
    image_url: "https://images.unsplash.com/photo-1600334129128-8dfd71dfd5f3?w=800&h=600&fit=crop",
    price: 200
  },
  {
    title: "Romantic Dinner",
    description: "A special evening with delicious food and wine.",
    category: "hobby",
    priority: "low",
    image_url: "https://images.unsplash.com/photo-1529692236671-f1b6f5d8d6c9?w=800&h=600&fit=crop",
    price: 80
  },
  {
    title: "Road Trip",
    description: "Exploring new places together on the open road.",
    category: "reizen",
    priority: "low",
    image_url: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=800&h=600&fit=crop",
    price: 250
  },
  {
    title: "Beach Day",
    description: "A sunny day by the sea with sand and waves.",
    category: "hobby",
    priority: "low",
    image_url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&h=600&fit=crop",
    price: 50
  }
];

export async function seedExampleGifts(coupleId: string): Promise<void> {
  const supabase = createSupabaseClient();

  try {
    const now = Math.floor(Date.now() / 1000);
    const giftsToInsert = exampleGifts.map((gift, idx) => ({
      registry_id: coupleId,
      title: gift.title,
      description: gift.description,
      price: gift.price,
      category: gift.category,
      priority: gift.priority,
      image_url: gift.image_url,
      is_claimed: false,
      sort_index: now - idx,
    }));

    // First try inserting with registry_id (newer schema). If that fails due to
    // an unknown column, retry with couple_id (older schema).
    let insertError: { message?: string; code?: string } | null = null;
    {
      const res = await supabase
        .from('gifts')
        .insert(giftsToInsert);
      insertError = res.error ?? null;
    }
    if (insertError) {
      const msg = (insertError.message || '').toString().toLowerCase();
      const code = (insertError.code || '').toString();
      // Only attempt legacy fallback if registry_id is the unknown column
      if (code === '42703' && msg.includes('registry_id')) {
        const giftsToInsertLegacy = giftsToInsert.map(({ registry_id, ...rest }) => ({
          couple_id: registry_id,
          ...rest,
        }));
        const res2 = await supabase
          .from('gifts')
          .insert(giftsToInsertLegacy);
        insertError = res2.error ?? null;
      }
    }

    if (insertError) {
      try {
        console.error('Error seeding example gifts:', JSON.stringify(insertError));
      } catch {
        console.error('Error seeding example gifts:', insertError);
      }
      return; // Best-effort: don't block callers
    }

  } catch (error) {
    console.error('Failed to seed example gifts:', error);
    throw error;
  }
}
