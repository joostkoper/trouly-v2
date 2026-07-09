import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('query') || 'wedding';
  const perPage = searchParams.get('per_page') || '15';
  const page = searchParams.get('page') || '1';

  // Check if API key is available
  if (!process.env.PEXELS_API_KEY) {
    return NextResponse.json(
      { error: 'Pexels API key not configured' },
      { status: 500 }
    );
  }

  try {
    const response = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${perPage}&page=${page}&orientation=landscape`,
      {
        headers: {
          'Authorization': process.env.PEXELS_API_KEY,
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Pexels API error: ${response.status}`);
    }

    const data = await response.json();

    // Transform the data to match our expected format
    // Use a modest thumbnail for the grid (`url`) and the highest quality for selection (`full`)
    const photos = data.photos.map((photo: { id: number; src: { large: string; large2x?: string; original: string; medium: string; landscape?: string }; photographer: string; alt: string }) => ({
      id: photo.id.toString(),
      url: photo.src.large || photo.src.medium,
      full: photo.src.original || photo.src.large2x || photo.src.large,
      photographer: photo.photographer,
      alt: photo.alt || `Photo by ${photo.photographer}`,
    }));

    return NextResponse.json({ photos });
  } catch (error) {
    console.error('Error fetching from Pexels:', error);
    return NextResponse.json(
      { error: 'Failed to fetch images from Pexels' },
      { status: 500 }
    );
  }
}
