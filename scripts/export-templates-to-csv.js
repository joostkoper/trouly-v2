#!/usr/bin/env node
/*
  Export all existing sjablonen (base + extras) to CSV for importing
  into the `templates` table.

  Reads:
    - src/data/templates.ts (baseTemplates)
    - src/data/templates.extra.json (extras)

  Writes:
    - export/templates.csv

  Usage:
    node scripts/export-templates-to-csv.js
*/

const fs = require('fs');
const path = require('path');

const root = process.cwd();
const baseTs = path.join(root, 'src', 'data', 'templates.ts');
const extraJson = path.join(root, 'src', 'data', 'templates.extra.json');
const outDir = path.join(root, 'export');
const outCsv = path.join(outDir, 'templates.csv');

function safeRead(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (e) {
    return null;
  }
}

function parseBaseTemplates(tsSource) {
  if (!tsSource) return [];
  const startKey = 'const baseTemplates';
  const startIdx = tsSource.indexOf(startKey);
  if (startIdx === -1) return [];
  const arrStart = tsSource.indexOf('[', startIdx);
  if (arrStart === -1) return [];
  // Extract the array literal by bracket matching
  let depth = 0;
  let end = arrStart;
  for (let i = arrStart; i < tsSource.length; i++) {
    const ch = tsSource[i];
    if (ch === '[') depth++;
    else if (ch === ']') depth--;
    if (depth === 0) { end = i; break; }
  }
  const arrLiteral = tsSource.slice(arrStart, end + 1); // inclusive
  // Evaluate the array literal safely in a VM-like scope
  const sandbox = {};
  const fn = new Function('sandbox', `with (sandbox) { return (${arrLiteral}); }`);
  try {
    const arr = fn({});
    if (Array.isArray(arr)) return arr;
    return [];
  } catch (e) {
    console.warn('Failed to parse base templates TS:', e.message);
    return [];
  }
}

function parseExtras(jsonSource) {
  if (!jsonSource) return [];
  try {
    const arr = JSON.parse(jsonSource);
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    console.warn('Failed to parse extras JSON:', e.message);
    return [];
  }
}

function dedupeKeepLast(items) {
  const map = new Map();
  for (const t of items) {
    if (!t || !t.id) continue;
    map.set(String(t.id), t);
  }
  return Array.from(map.values());
}

function normalizeCategory(title, description, category) {
  if (category && category !== 'donation') return category;
  const txt = `${title || ''} ${description || ''}`.toLowerCase();
  const has = (...keys) => keys.some((k) => txt.includes(k));
  if (has('fonds','fund','potje','huwelijksreis','reisfonds','spaargeld','honeymoon')) return 'funds';
  if (has('restaurant','diner','lunch','ontbijt','brunch','culinair','fine dining','eten','dining')) return 'dining';
  if (has('spa','massage','wellness','sauna','ontspanning','relax')) return 'relaxation';
  if (has('hotel','resort','airbnb','overnachting','verblijf','suite','stays')) return 'stays';
  if (has('vlucht','vluchten','vliegen','ticket','trein','bus','vervoer','auto','huurauto','rental car','ferry','boot','transport')) return 'transport';
  if (has('strand','beach','berg','bergen','mountain','forest','bos','natuur','meer ','lake ','park','nature')) return 'nature';
  if (has('romantisch','romance','liefde','love','date','romantic')) return 'romance';
  if (has('museum','concert','theater','opera','cultureel','cultural','kunst','art','galerie','gallery','film','bioscoop','cinema')) return 'cultural';
  if (has('huis','home','keuken','kitchen','apparaat','appliance','servies','pannen','bed','beddengoed','linnen','handdoek','towel','bestek','vaas','meubel','furniture','essentials')) return 'essentials';
  if (has('avontuur','adventure','ballon','ballonvaart','paraglide','paragliding','duik','duiken','ski','snowboard','safari','trekking','hike','wandelen','road trip','zipline')) return 'adventure';
  if (has('workshop','proeverij','wijnproeverij','les','cursus','ervaring','experience','kookworkshop','kook','cooking class','schilder','painting','activity','activiteiten')) return 'activities';
  return 'activities';
}

function toCsvValue(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

(function main() {
  const tsSource = safeRead(baseTs);
  const jsonSource = safeRead(extraJson);
  const base = parseBaseTemplates(tsSource);
  const extras = parseExtras(jsonSource);
  const merged = dedupeKeepLast([...base, ...extras]);

  // Normalize and select fields
  const rows = merged.map((t) => ({
    id: String(t.id || ''),
    category: normalizeCategory(t.title, t.description, t.category),
    title: t.title || '',
    description: t.description || '',
    image_url: t.image_url || '',
    price: t.price ?? '',
    location: t.location ?? '',
    website_url: t.website_url ?? t.store_url ?? '',
  }));

  // Ensure output dir
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const header = ['id','category','title','description','image_url','price','location','website_url'];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push([
      toCsvValue(r.id),
      toCsvValue(r.category),
      toCsvValue(r.title),
      toCsvValue(r.description),
      toCsvValue(r.image_url),
      toCsvValue(r.price),
      toCsvValue(r.location),
      toCsvValue(r.website_url),
    ].join(','));
  }

  fs.writeFileSync(outCsv, lines.join('\n'), 'utf8');
  console.log(`Exported ${rows.length} templates → ${path.relative(root, outCsv)}`);
})();

