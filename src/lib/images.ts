export interface ImageResult {
  id: string;
  url: string;      // grid-friendly image
  full: string;     // high-res/full image
  photographer: string;
  alt: string;
  source: 'pexels' | 'unsplash';
}

async function fetchFromPexels(query: string, page = 1, perPage = 15): Promise<ImageResult[]> {
  const res = await fetch(`/api/pexels?query=${encodeURIComponent(query)}&per_page=${perPage}&page=${page}`);
  if (!res.ok) throw new Error(`Pexels HTTP ${res.status}`);
  const data = (await res.json()) as { photos?: ImageResult[] };
  const photos = (data.photos || []).map((p) => ({ ...p, source: 'pexels' as const }));
  return photos;
}

async function fetchFromUnsplash(query: string, page = 1, perPage = 15): Promise<ImageResult[]> {
  const res = await fetch(`/api/unsplash?query=${encodeURIComponent(query)}&per_page=${perPage}&page=${page}`);
  if (!res.ok) throw new Error(`Unsplash HTTP ${res.status}`);
  const data = (await res.json()) as { photos?: ImageResult[] };
  return data.photos || [];
}

export async function fetchCombinedImages(query: string = 'wedding', page = 1): Promise<ImageResult[]> {
  const [pexels, unsplash] = await Promise.allSettled([
    fetchFromPexels(query, page, 15),
    fetchFromUnsplash(query, page, 15),
  ]);

  const results: ImageResult[] = [];
  if (pexels.status === 'fulfilled') results.push(...pexels.value);
  if (unsplash.status === 'fulfilled') results.push(...unsplash.value);

  // Simple interleave for variety: alternate sources where possible
  const pList = results.filter(r => r.source === 'pexels');
  const uList = results.filter(r => r.source === 'unsplash');
  const interleaved: ImageResult[] = [];
  const max = Math.max(pList.length, uList.length);
  for (let i = 0; i < max; i++) {
    if (pList[i]) interleaved.push(pList[i]);
    if (uList[i]) interleaved.push(uList[i]);
  }
  return interleaved.length ? interleaved : results;
}
