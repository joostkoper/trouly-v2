import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('query') || 'wedding';
  const perPage = searchParams.get('per_page') || '15';
  const page = searchParams.get('page') || '1';

  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) {
    return NextResponse.json(
      { error: 'Unsplash API key not configured' },
      { status: 500 }
    );
  }

  try {
    const response = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=${perPage}&page=${page}&orientation=landscape&content_filter=high`,
      {
        headers: {
          Authorization: `Client-ID ${key}`,
          'Accept-Version': 'v1',
        },
        // Force edge-friendly mode
        cache: 'no-store',
      }
    );

    if (!response.ok) {
      throw new Error(`Unsplash API error: ${response.status}`);
    }

    const data = await response.json();
    type UnsplashItem = {
      id: string | number;
      urls?: { regular?: string; small?: string; thumb?: string; full?: string };
      user?: { name?: string };
      alt_description?: string | null;
      description?: string | null;
    };
    const raw: UnsplashItem[] = (data.results || []) as UnsplashItem[];
    const photos = raw.map((item) => ({
      id: String(item.id),
      url: item.urls?.regular || item.urls?.small || item.urls?.thumb || '',
      full: item.urls?.full || item.urls?.regular || '',
      photographer: item.user?.name || 'Unsplash',
      alt: item.alt_description || item.description || 'Unsplash photo',
      source: 'unsplash' as const,
    }));

    return NextResponse.json({ photos });
  } catch (error) {
    console.error('Error fetching from Unsplash:', error);
    return NextResponse.json(
      { error: 'Failed to fetch images from Unsplash' },
      { status: 500 }
    );
  }
}
