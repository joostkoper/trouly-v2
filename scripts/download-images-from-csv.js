#!/usr/bin/env node
/*
  Download and process images from a CSV (Title,URL).

  - Resizes and center-crops to target size (default 1200x750, 16:10)
  - Converts to WebP (or JPEG) with configurable quality
  - Saves to an output folder with names like: Cadeau-afbeelding-{title}.webp
  - Emits a manifest CSV mapping Title,SourceURL,SavedFilename,Width,Height,Format,SizeKB

  Usage:
    node scripts/download-images-from-csv.js \
      --csv export/templates.csv \
      --out assets/cadeau-afbeeldingen \
      --width 1200 --height 750 \
      --quality 82 \
      --format webp \
      --prefix "Cadeau-afbeelding-" \
      --concurrency 5

  Notes:
  - Requires Node 18+ (built-in fetch) and the 'sharp' package:
      npm i -D sharp
*/

const fs = require('fs');
const path = require('path');
let sharp;
try { sharp = require('sharp'); } catch (e) {
  console.error('Missing dependency: sharp. Install it with: npm i -D sharp');
  process.exit(1);
}

function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
      out[key] = val;
    }
  }
  return out;
}

function ensureDirSync(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// Minimal CSV parser for simple Title,URL rows with optional quotes
function parseCSV(content) {
  const rows = [];
  let i = 0, field = '', row = [], inQuotes = false;
  const pushField = () => { row.push(field); field = ''; };
  const pushRow = () => { if (row.length) rows.push(row); row = []; };
  while (i < content.length) {
    const ch = content[i++];
    if (inQuotes) {
      if (ch === '"') {
        if (content[i] === '"') { field += '"'; i++; } else { inQuotes = false; }
      } else { field += ch; }
    } else {
      if (ch === '"') { inQuotes = true; }
      else if (ch === ',') { pushField(); }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && content[i] === '\n') i++; pushField(); pushRow(); }
      else { field += ch; }
    }
  }
  if (field.length || row.length) { pushField(); pushRow(); }
  return rows;
}

function normalizeHeader(val) { return String(val || '').trim().toLowerCase(); }

function slugify(input) {
  const s = String(input || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-').toLowerCase();
  return s || 'item';
}

function uniqueName(base, ext, used) {
  let name = `${base}.${ext}`;
  let n = 1;
  while (used.has(name)) {
    name = `${base}-${n++}.${ext}`;
  }
  used.add(name);
  return name;
}

async function downloadBuffer(url, timeoutMs = 30000) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'Trouly-Image-Downloader/1.0', 'Accept': 'image/*,*/*;q=0.8' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const ab = await res.arrayBuffer();
    return Buffer.from(ab);
  } finally {
    clearTimeout(t);
  }
}

async function processImage(buf, { width, height, format, quality }) {
  const img = sharp(buf).rotate();
  const resized = img.resize(width, height, { fit: 'cover', position: 'attention' });
  if (format === 'jpeg' || format === 'jpg') {
    return resized.jpeg({ quality: Number(quality) || 82 }).toBuffer();
  }
  // default webp
  return resized.webp({ quality: Number(quality) || 82 }).toBuffer();
}

async function main() {
  const args = parseArgs(process.argv);
  const csvPath = args.csv || args.input;
  const outDir = args.out || 'assets/cadeau-afbeeldingen';
  const width = Number(args.width || 1200);
  const height = Number(args.height || 750);
  const quality = Number(args.quality || 82);
  const format = String(args.format || 'webp').toLowerCase();
  const prefix = String(args.prefix || 'Cadeau-afbeelding-');
  const concurrency = Math.max(1, Math.min(16, Number(args.concurrency || 5)));

  if (!csvPath) {
    console.error('Usage: node scripts/download-images-from-csv.js --csv path/to.csv [--out dir] [--width 1200] [--height 750] [--quality 82] [--format webp|jpeg] [--prefix Cadeau-afbeelding-] [--concurrency 5]');
    process.exit(1);
  }

  const raw = fs.readFileSync(csvPath, 'utf8');
  const rows = parseCSV(raw);
  if (!rows.length) { console.error('Empty CSV'); process.exit(1); }

  // Resolve headers
  const header = rows[0].map((h) => normalizeHeader(h));
  const ti = header.findIndex((h) => ['title', 'naam', 'name'].includes(h));
  const ui = header.findIndex((h) => ['url', 'image', 'image_url', 'afbeelding', 'link'].includes(h));
  if (ti < 0 || ui < 0) {
    console.error('CSV must have headers including Title and URL. Found:', header.join(','));
    process.exit(1);
  }

  const data = rows.slice(1).filter(r => r.length >= Math.max(ti, ui) + 1 && r[ti] && r[ui]).map(r => ({ title: r[ti].trim(), url: r[ui].trim() }));
  if (!data.length) { console.error('No valid rows found (Title, URL)'); process.exit(1); }

  ensureDirSync(outDir);
  const manifest = [];
  const used = new Set(fs.readdirSync(outDir).filter(f => fs.statSync(path.join(outDir, f)).isFile()));

  let active = 0, idx = 0, ok = 0, fail = 0;
  function next() {
    if (idx >= data.length) return Promise.resolve();
    const job = data[idx++];
    active++;
    return worker(job).finally(() => { active--; });
  }

  async function worker({ title, url }) {
    const base = prefix + slugify(title);
    const ext = (format === 'jpeg' || format === 'jpg') ? 'jpg' : 'webp';
    const filename = uniqueName(base, ext, used);
    const outPath = path.join(outDir, filename);
    try {
      const buf = await downloadBuffer(url);
      const outBuf = await processImage(buf, { width, height, format, quality });
      fs.writeFileSync(outPath, outBuf);
      const kb = Math.round(outBuf.length / 1024);
      manifest.push({ Title: title, SourceURL: url, SavedFilename: filename, Width: width, Height: height, Format: ext, SizeKB: kb });
      ok++;
      process.stdout.write(`✔ Saved ${filename} (${kb}KB)\n`);
    } catch (e) {
      fail++;
      process.stderr.write(`✖ Failed ${base}: ${e.message || e}\n`);
    }
  }

  // Simple concurrency pool
  const pool = Array.from({ length: concurrency }, () => next());
  await Promise.all(pool.map(async () => {
    while (idx < data.length) {
      await next();
    }
  }));

  // Write manifest
  const manifestCsv = ['Title,SourceURL,SavedFilename,Width,Height,Format,SizeKB']
    .concat(manifest.map(r => [r.Title, r.SourceURL, r.SavedFilename, r.Width, r.Height, r.Format, r.SizeKB].map(v => {
      const s = String(v ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n') ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(',')))
    .join('\n');
  fs.writeFileSync(path.join(outDir, 'manifest.csv'), manifestCsv, 'utf8');

  console.log(`\nDone. Success: ${ok}, Failed: ${fail}. Output: ${outDir}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

