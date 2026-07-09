import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://www.trouly.nl';
  const lastMod = new Date();

  const routes = [
    '',
    '/hoe-werkt-het',
    '/ons-verhaal',
    '/prijzen',
    '/faq',
    '/blog',
  ] as const;

  return routes.map((path) => ({
    url: `${base}${path}`,
    lastModified: lastMod,
    changeFrequency: 'weekly',
    priority: path === '' ? 1 : 0.8,
  }));
}

