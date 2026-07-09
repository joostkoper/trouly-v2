#!/usr/bin/env node
/*
  Fix duplicate template images for a specific URL by assigning unique, relevant
  images per item using Unsplash first, then Pexels.

  Usage:
    env-cmd -f .env.development node scripts/fix-duplicate-template-images.js --target-url "https://images.pexels.com/..."

  Notes:
    - Reads and writes src/data/templates.extra.json
    - Only updates entries whose image_url === target-url
    - Picks different images using English queries derived from title/description
*/

const fs = require('fs');
const path = require('path');

const UNSPLASH_KEY = process.env.UNSPLASH_ACCESS_KEY;
const PEXELS_KEY = process.env.PEXELS_API_KEY;
if (!UNSPLASH_KEY) {
  console.error('Missing UNSPLASH_ACCESS_KEY in env');
  process.exit(2);
}
if (!PEXELS_KEY) {
  console.error('Missing PEXELS_API_KEY in env');
  process.exit(2);
}

const arg = (name, fallback = undefined) => {
  const idx = process.argv.findIndex((v) => v === name || v.startsWith(name + '='));
  if (idx === -1) return fallback;
  const eq = process.argv[idx].indexOf('=');
  if (eq !== -1) return process.argv[idx].slice(eq + 1);
  const next = process.argv[idx + 1];
  return next && !next.startsWith('--') ? next : fallback;
};

const targetUrl = arg('--target-url') || arg('--url');
if (!targetUrl) {
  console.error('Usage: node scripts/fix-duplicate-template-images.js --target-url "https://..."');
  process.exit(1);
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
    ['ballonvaart', 'hot air balloon'], ['paragliding', 'paragliding'], ['duiken', 'scuba diving'], ['ski', 'skiing'], ['snowboard', 'snowboarding'], ['safari', 'safari'], ['wandelen', 'hiking'], ['trekking', 'trekking'], ['roadtrip', 'road trip'],
    ['workshop', 'workshop'], ['proeverij', 'tasting'], ['wijnproeverij', 'wine tasting'], ['les', 'lesson'], ['cursus', 'course'], ['ervaring', 'experience'], ['kookworkshop', 'cooking class'], ['schilder', 'painting']
  ];
  let out = String(text || '').toLowerCase();
  for (const [nl, en] of map) out = out.replaceAll(nl, en);
  return out.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function buildEnglishQuery(title, description) {
  // Targeted boosters for tricky Dutch terms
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
  let base = translateToEnglishKeywords(`${title} ${description}`);
  const words = Array.from(new Set(base.split(/[^a-z0-9]+/).filter(Boolean)));
  const englishWords = words.filter(w => /^[a-z]+$/.test(w));
  return (englishWords.slice(0, 6).join(' ') || 'wedding couple');
}

async function unsplashSearch(query, perPage = 20, page = 1) {
  const url = new URL('https://api.unsplash.com/search/photos');
  url.searchParams.set('query', query);
  url.searchParams.set('per_page', String(perPage));
  url.searchParams.set('page', String(page));
  url.searchParams.set('orientation', 'landscape');
  url.searchParams.set('content_filter', 'high');
  const res = await fetch(url, { headers: { Authorization: `Client-ID ${UNSPLASH_KEY}` } });
  if (!res.ok) throw new Error(`Unsplash error ${res.status}`);
  return res.json();
}

async function pexelsSearch(query, perPage = 20, page = 1) {
  const url = new URL('https://api.pexels.com/v1/search');
  url.searchParams.set('query', query);
  url.searchParams.set('per_page', String(perPage));
  url.searchParams.set('page', String(page));
  url.searchParams.set('orientation', 'landscape');
  const res = await fetch(url, { headers: { Authorization: PEXELS_KEY } });
  if (!res.ok) throw new Error(`Pexels error ${res.status}`);
  return res.json();
}

function normalizeUnsplash(u) {
  const base = u.raw || u.regular || u.full || u.small;
  if (!base) return null;
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}w=500&h=300&fit=crop&crop=center`;
}

async function findUniqueImage(title, description, used) {
  const q = buildEnglishQuery(title, description);
  for (let page = 1; page <= 3; page++) {
    try {
      const data = await unsplashSearch(q, 20, page);
      for (const r of data.results || []) {
        const url = normalizeUnsplash(r.urls || {});
        if (url && !used.has(url)) return url;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 120));
  }
  for (let page = 1; page <= 3; page++) {
    try {
      const data = await pexelsSearch(q, 20, page);
      for (const p of data.photos || []) {
        const url = p?.src?.landscape;
        if (url && !used.has(url)) return url;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 120));
  }
  return null;
}

async function main() {
  const extraPath = path.resolve(process.cwd(), 'src/data/templates.extra.json');
  if (!fs.existsSync(extraPath)) {
    console.error('templates.extra.json not found');
    process.exit(1);
  }
  const items = JSON.parse(fs.readFileSync(extraPath, 'utf8'));
  if (!Array.isArray(items)) {
    console.error('templates.extra.json must be an array');
    process.exit(1);
  }

  const allImages = new Set(items.map(i => i.image_url).filter(Boolean));
  const targets = items.filter(i => i.image_url === targetUrl);
  if (targets.length === 0) {
    console.log('No items found with the target URL. Nothing to do.');
    return;
  }

  console.log(`Found ${targets.length} items using the target image. Replacing with unique images...`);
  for (const it of targets) {
    const url = await findUniqueImage(it.title, it.description, allImages);
    if (url) {
      it.image_url = url;
      allImages.add(url);
      console.log(`Updated: ${it.title} -> ${url}`);
    } else {
      console.warn(`Could not find unique image for: ${it.title}`);
    }
    await new Promise((r) => setTimeout(r, 150));
  }

  fs.writeFileSync(extraPath, JSON.stringify(items, null, 2) + '\n', 'utf8');
  console.log('templates.extra.json updated.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
