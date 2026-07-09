#!/usr/bin/env node
/*
  Generate image_url and inferred category for gift templates using Unsplash.

  Usage:
    env-cmd -f .env.development node scripts/generate-template-images.js --input path/to/templates.json

  Input JSON format: Array of objects with fields:
    - title (string, required)
    - description (string, required)
    - price (number, optional)
    - category (string, optional; inferred when missing)
    - id (string, optional; slugified from title if missing)

  Writes/updates src/data/templates.extra.json with enriched entries.
*/

const fs = require('fs');
const path = require('path');

const UNSPLASH_KEY = process.env.UNSPLASH_ACCESS_KEY;
if (!UNSPLASH_KEY) {
  console.error('Missing UNSPLASH_ACCESS_KEY in env');
  process.exit(2);
}
const PEXELS_KEY = process.env.PEXELS_API_KEY;

const arg = (name, fallback = undefined) => {
  const idx = process.argv.findIndex((v) => v === name || v.startsWith(name + '='));
  if (idx === -1) return fallback;
  const eq = process.argv[idx].indexOf('=');
  if (eq !== -1) return process.argv[idx].slice(eq + 1);
  const next = process.argv[idx + 1];
  return next && !next.startsWith('--') ? next : fallback;
};

const inputPath = arg('--input') || arg('-i');
if (!inputPath) {
  console.error('Usage: node scripts/generate-template-images.js --input templates.json');
  process.exit(1);
}

function slugify(str) {
  return String(str || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function inferCategory(title, description) {
  const txt = `${title || ''} ${description || ''}`.toLowerCase();
  const has = (...keys) => keys.some((k) => txt.includes(k));

  // Donation vs Funds
  if (has('donatie', 'donation', 'bijdrage')) return 'donation';
  if (has('fonds', 'fund', 'potje', 'huwelijksreis', 'reisfonds', 'spaargeld', 'honeymoon')) return 'funds';

  // Dining
  if (has('restaurant', 'diner', 'uit eten', 'lunch', 'ontbijt', 'brunch', 'culinair', 'fine dining')) return 'dining';

  // Relaxation
  if (has('spa', 'massage', 'wellness', 'sauna', 'ontspanning', 'relax')) return 'relaxation';

  // Stays (hotels, resorts, airbnb)
  if (has('hotel', 'resort', 'airbnb', 'overnachting', 'verblijf', 'suite')) return 'stays';

  // Transport
  if (has('vlucht', 'vluchten', 'vliegen', 'ticket', 'trein', 'bus', 'vervoer', 'auto', 'huurauto', 'rental car', 'ferry', 'boot')) return 'transport';

  // Nature
  if (has('strand', 'beach', 'berg', 'mountain', 'bos', 'forest', 'natuur', 'meer', 'lake', 'park')) return 'nature';

  // Romance
  if (has('romantisch', 'romance', 'liefde', 'love', 'date')) return 'romance';

  // Cultural
  if (has('museum', 'concert', 'theater', 'opera', 'cultureel', 'cultural', 'kunst', 'art', 'galerie', 'gallery', 'film', 'bioscoop')) return 'cultural';

  // Essentials (household / home / appliances)
  if (has('huis', 'keuken', 'kitchen', 'apparaat', 'appliance', 'servies', 'pannen', 'bed', 'beddengoed', 'linnen', 'handdoek', 'towel', 'bestek', 'cutlery', 'vaas', 'vase', 'meubel')) return 'essentials';

  // Activities & Adventure default split
  if (has('avontuur', 'adventure', 'ballon', 'ballonvaart', 'paraglide', 'paragliding', 'duik', 'duiken', 'ski', 'snowboard', 'safari', 'trekking', 'hike', 'road trip')) return 'adventure';
  if (has('workshop', 'proeverij', 'wijnproeverij', 'les', 'cursus', 'ervaring', 'experience', 'kookworkshop', 'kook', 'kunst', 'schilder')) return 'activities';

  return 'activities';
}

async function unsplashSearch(query, perPage = 1) {
  const url = new URL('https://api.unsplash.com/search/photos');
  url.searchParams.set('query', query);
  url.searchParams.set('per_page', String(perPage));
  url.searchParams.set('orientation', 'landscape');
  url.searchParams.set('content_filter', 'high');
  const res = await fetch(url, { headers: { Authorization: `Client-ID ${UNSPLASH_KEY}` } });
  if (!res.ok) throw new Error(`Unsplash error ${res.status}`);
  return res.json();
}

async function pexelsSearch(query, perPage = 1) {
  if (!PEXELS_KEY) throw new Error('Missing PEXELS_API_KEY');
  const url = new URL('https://api.pexels.com/v1/search');
  url.searchParams.set('query', query);
  url.searchParams.set('per_page', String(perPage));
  url.searchParams.set('orientation', 'landscape');
  const res = await fetch(url, { headers: { Authorization: PEXELS_KEY } });
  if (!res.ok) throw new Error(`Pexels error ${res.status}`);
  return res.json();
}

function translateToEnglishKeywords(text) {
  const map = [
    ['huwelijksreis', 'honeymoon'],
    ['vlucht', 'flight'], ['vluchten', 'flights'], ['vliegen', 'flight'],
    ['reis', 'travel'], ['reizen', 'travel'],
    ['restaurant', 'restaurant'], ['diner', 'dinner'], ['uit eten', 'restaurant'],
    ['lunch', 'lunch'], ['ontbijt', 'breakfast'], ['brunch', 'brunch'],
    ['spa', 'spa'], ['massage', 'massage'], ['wellness', 'spa'], ['sauna', 'sauna'],
    ['hotel', 'hotel'], ['resort', 'resort'], ['airbnb', 'airbnb'], ['overnachting', 'hotel stay'], ['verblijf', 'hotel stay'],
    ['trein', 'train'], ['bus', 'bus'], ['vervoer', 'transport'], ['auto', 'car'], ['huurauto', 'rental car'],
    ['strand', 'beach'], ['berg', 'mountain'], ['bergen', 'mountains'], ['bos', 'forest'], ['natuur', 'nature'], ['meer ', 'lake '],
    ['romantisch', 'romantic'], ['liefde', 'love'], ['date', 'date'],
    ['museum', 'museum'], ['concert', 'concert'], ['theater', 'theatre'], ['opera', 'opera'], ['cultureel', 'cultural'], ['kunst', 'art'], ['galerie', 'gallery'], ['bioscoop', 'cinema'], ['film', 'movie'],
    ['huis', 'home'], ['keuken', 'kitchen'], ['apparaat', 'appliance'], ['servies', 'tableware'], ['pannen', 'cookware'], ['bed', 'bed'], ['beddengoed', 'bedding'], ['linnen', 'linen'], ['handdoek', 'towel'], ['bestek', 'cutlery'], ['vaas', 'vase'], ['meubel', 'furniture'],
    ['ballonvaart', 'hot air balloon'], ['paragliding', 'paragliding'], ['paragliden', 'paragliding'], ['duiken', 'scuba diving'], ['onderwater fotografie', 'underwater photography'], ['ski', 'skiing'], ['snowboard', 'snowboarding'], ['safari', 'safari'], ['wandelen', 'hiking'], ['trekking', 'trekking'], ['roadtrip', 'road trip'],
    ['workshop', 'workshop'], ['proeverij', 'tasting'], ['wijnproeverij', 'wine tasting'], ['les', 'lesson'], ['cursus', 'course'], ['ervaring', 'experience'], ['kookworkshop', 'cooking class'], ['schilder', 'painting']
  ];
  let out = text.toLowerCase();
  for (const [nl, en] of map) {
    out = out.replaceAll(nl, en);
  }
  // Remove diacritics, keep ascii
  out = out.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return out;
}

function buildEnglishQuery(title, description, category) {
  // Specific boosters for Dutch titles to high-signal English phrases
  const specials = [
    [/\bgondel(rit)?\b/i, 'gondola venice ride'],
    [/helikoptervlucht/i, 'helicopter tour'],
    [/historische stadstour/i, 'historic city tour'],
    [/hondenslee/i, 'dog sledding'],
    [/huisfonds/i, 'home fund house'],
    [/huurauto/i, 'car rental'],
    [/kaas\s*maken/i, 'cheese making class'],
    [/kaasproeverij/i, 'cheese tasting'],
    [/kajak|kajakken/i, 'kayaking'],
    [/keukenfonds/i, 'kitchen fund'],
    [/klim\s*avontuur/i, 'rock climbing adventure'],
    [/koffer/i, 'suitcase luggage'],
    [/koffie(voorraad)?/i, 'coffee beans'],
    [/kookles|kookworkshop/i, 'cooking class'],
    [/lokale\s*markt/i, 'local market'],
    [/luau/i, 'hawaii luau'],
    [/maaltijd\s*thuis/i, 'home cooked meal'],
    [/meditatie/i, 'meditation'],
    [/meubelfonds/i, 'furniture fund'],
    [/minimoon/i, 'mini moon romantic getaway'],
    [/museumtour/i, 'museum tour'],
    [/muziekfestival/i, 'music festival'],
    [/natuurparkpas/i, 'national park pass'],
    [/onderwater\s*fotografie/i, 'underwater photography'],
    [/paragliden/i, 'paragliding'],
    [/picknick/i, 'picnic'],
  ];
  for (const [re, en] of specials) {
    if (re.test(String(title))) return en;
  }
  const base = translateToEnglishKeywords(`${title} ${description}`);
  // Keep only simple a-z tokens to bias towards English queries
  const words = Array.from(new Set(base.split(/[^a-z0-9]+/).filter(Boolean))).filter(w => /^[a-z]+$/.test(w));
  const primary = words.slice(0, 6).join(' ');
  if (primary) return primary;
  // fallback to category keywords
  const fallback = {
    donation: 'donation registry couple',
    funds: 'honeymoon travel couple',
    adventure: 'travel destination adventure',
    activities: 'couple activity experience',
    relaxation: 'spa wellness massage',
    cultural: 'museum concert theatre art',
    dining: 'fine dining restaurant',
    essentials: 'home kitchen household',
    stays: 'hotel resort airbnb',
    transport: 'flight airplane train travel',
    nature: 'nature landscape beach mountain forest',
    romance: 'romantic couple date',
  }[category] || 'wedding couple';
  return fallback;
}

async function findImageUrl(title, category, description) {
  const primaryQuery = buildEnglishQuery(title, description, category);
  const catQuery = buildEnglishQuery('', '', category);

  const attempts = [
    async () => {
      const data = await unsplashSearch(primaryQuery, 1);
      const item = (data.results || [])[0];
      if (item?.urls?.raw || item?.urls?.regular) {
        const u = item.urls.raw || item.urls.regular;
        const sep = u.includes('?') ? '&' : '?';
        return `${u}${sep}w=500&h=300&fit=crop&crop=center`;
      }
      return null;
    },
    async () => {
      const data = await pexelsSearch(primaryQuery, 1);
      const p = (data.photos || [])[0];
      if (p?.src?.landscape) return p.src.landscape;
      return null;
    },
    async () => {
      const data = await unsplashSearch(catQuery, 1);
      const item = (data.results || [])[0];
      if (item?.urls?.raw || item?.urls?.regular) {
        const u = item.urls.raw || item.urls.regular;
        const sep = u.includes('?') ? '&' : '?';
        return `${u}${sep}w=500&h=300&fit=crop&crop=center`;
      }
      return null;
    },
    async () => {
      const data = await pexelsSearch(catQuery, 1);
      const p = (data.photos || [])[0];
      if (p?.src?.landscape) return p.src.landscape;
      return null;
    },
  ];

  for (const fn of attempts) {
    try {
      const url = await fn();
      if (url) return url;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  return 'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=500&h=300&fit=crop&crop=center';
}

async function main() {
  const inputAbs = path.resolve(process.cwd(), inputPath);
  const items = JSON.parse(fs.readFileSync(inputAbs, 'utf8'));
  if (!Array.isArray(items)) {
    console.error('Input must be a JSON array');
    process.exit(1);
  }

  const extraPath = path.resolve(process.cwd(), 'src/data/templates.extra.json');
  let existing = [];
  if (fs.existsSync(extraPath)) {
    try { existing = JSON.parse(fs.readFileSync(extraPath, 'utf8')); } catch {}
  }
  const byId = new Map(existing.map((e) => [e.id, e]));

  for (const row of items) {
    const title = String(row.title || '').trim();
    const description = String(row.description || '').trim();
    if (!title || !description) {
      console.warn('Skipping item without title/description:', row);
      continue;
    }
    const id = row.id ? String(row.id) : slugify(title);
    const category = row.category ? String(row.category) : inferCategory(title, description);
    const price = typeof row.price === 'number' ? row.price : undefined;

    let image_url = row.image_url && String(row.image_url);
    if (!image_url) {
      image_url = await findImageUrl(title, category, description);
    }

    byId.set(id, { id, title, description, category, image_url, ...(price ? { price } : {}) });

    // Throttle between items to respect rate limits
    await new Promise((r) => setTimeout(r, 150));
  }

  const out = Array.from(byId.values());
  out.sort((a, b) => a.title.localeCompare(b.title, 'nl'));
  fs.writeFileSync(extraPath, JSON.stringify(out, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${out.length} templates to src/data/templates.extra.json`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
