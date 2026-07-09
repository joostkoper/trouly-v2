#!/usr/bin/env node
/*
  Bulk update descriptions in src/data/templates.extra.json

  Usage examples:
    # JSON mapping (preferred)
    env-cmd -f .env.development node scripts/bulk-update-template-descriptions.js \
      --input src/data/descriptions.json

    # CSV mapping (id,title,description)
    env-cmd -f .env.development node scripts/bulk-update-template-descriptions.js \
      --input src/data/descriptions.csv

    # Only update items with short/generic descriptions (default)
    # Use --force to update all matched ids regardless

  Mapping format (JSON array):
    [ { "id": "fine-dining", "description": "Nieuwe tekst...", "price": 150 }, ... ]
  Or CSV with header: id,title,description,price

  Matching:
    - Prefer id match (exact)
    - Fallback to slugified title match when id missing in mapping
*/

const fs = require('fs');
const path = require('path');

const arg = (name, fallback = undefined) => {
  const idx = process.argv.findIndex((v) => v === name || v.startsWith(name + '='));
  if (idx === -1) return fallback;
  const eq = process.argv[idx].indexOf('=');
  if (eq !== -1) return process.argv[idx].slice(eq + 1);
  const next = process.argv[idx + 1];
  return next && !next.startsWith('--') ? next : fallback;
};

const inputPath = arg('--input') || arg('-i');
const force = Boolean(arg('--force', false));
if (!inputPath) {
  console.error('Usage: node scripts/bulk-update-template-descriptions.js --input <mapping.json|csv> [--force]');
  process.exit(1);
}

function slugify(str) {
  return String(str || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function loadMapping(p) {
  const abs = path.resolve(process.cwd(), p);
  const raw = fs.readFileSync(abs, 'utf8');
  if (/\.json$/i.test(p)) {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) throw new Error('JSON mapping must be an array');
    return arr.map((r) => ({ id: r.id, title: r.title, description: r.description }));
  }
  if (/\.(csv|txt)$/i.test(p)) {
    const lines = raw.split(/\r?\n/).filter(Boolean);
    if (lines.length === 0) return [];
    const header = lines[0].split(',').map((s) => s.trim());
    const col = (name) => header.findIndex((h) => h.toLowerCase() === name);
    const idxId = col('id');
    const idxTitle = col('title');
    const idxDesc = col('description');
    const idxPrice = col('price');
    if (idxDesc === -1) throw new Error('CSV must include a description column');
    const out = [];
    for (let i = 1; i < lines.length; i++) {
      const row = lines[i];
      const cells = row.split(',');
      out.push({
        id: idxId >= 0 ? cells[idxId]?.trim() : undefined,
        title: idxTitle >= 0 ? cells[idxTitle]?.trim() : undefined,
        description: cells[idxDesc]?.trim(),
        price: idxPrice >= 0 ? Number(cells[idxPrice]) : undefined,
      });
    }
    return out;
  }
  throw new Error('Unsupported mapping format (use .json or .csv)');
}

function isGeneric(desc) {
  const d = String(desc || '').toLowerCase();
  if (d.length < 25) return true;
  const generic = ['draag bij', 'help ons', 'bijdrage', 'potje', 'donatie', 'gift', 'cadeau toevoegen'];
  return generic.some((s) => d.includes(s));
}

function main() {
  const extraPath = path.resolve(process.cwd(), 'src/data/templates.extra.json');
  if (!fs.existsSync(extraPath)) {
    console.error('src/data/templates.extra.json not found');
    process.exit(1);
  }
  const items = JSON.parse(fs.readFileSync(extraPath, 'utf8'));
  if (!Array.isArray(items)) {
    console.error('templates.extra.json must be an array');
    process.exit(1);
  }

  const mapping = loadMapping(inputPath);
  // Build lookup
  const byId = new Map(items.map((t) => [t.id, t]));
  const bySlugTitle = new Map(items.map((t) => [slugify(t.title), t]));
  let updated = 0;

  for (const m of mapping) {
    const keyId = m.id && String(m.id).trim();
    const keySlug = !keyId && m.title ? slugify(m.title) : undefined;
    const target = (keyId && byId.get(keyId)) || (keySlug && bySlugTitle.get(keySlug));
    if (!target) {
      console.warn('No template matched for mapping row:', m.title || m.id);
      continue;
    }
    if (!force && !isGeneric(target.description)) {
      continue; // skip non-generic unless forced
    }
    if (m.description && String(m.description).trim()) {
      target.description = String(m.description).trim();
      updated++;
    }
    if (typeof m.price === 'number' && !Number.isNaN(m.price)) {
      target.price = m.price;
      updated++;
    }
  }

  if (updated > 0) {
    fs.writeFileSync(extraPath, JSON.stringify(items, null, 2) + '\n', 'utf8');
    console.log(`Updated ${updated} descriptions in src/data/templates.extra.json`);
  } else {
    console.log('No descriptions updated. Use --force to override non-generic ones.');
  }
}

try { main(); } catch (e) { console.error(e); process.exit(1); }
