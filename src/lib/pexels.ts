export interface PexelsImage {
  id: string;
  url: string;     // thumbnail (medium size)
  full: string;    // full-size (large2x)
  photographer: string;
  alt: string;
}

export async function fetchPexelsImages(query: string = 'wedding'): Promise<PexelsImage[]> {
  try {
    const response = await fetch(`/api/pexels?query=${encodeURIComponent(query)}&per_page=15`);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (data.error) {
      throw new Error(data.error);
    }

    return data.photos || [];
  } catch (error) {
    console.error('Error fetching Pexels images:', error);
    throw error;
  }
}