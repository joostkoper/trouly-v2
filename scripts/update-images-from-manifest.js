#!/usr/bin/env node
/*
  Update DB image_url fields (templates, gifts) to point to locally hosted images.

  Input: Manifest CSV produced by scripts/download-images-from-csv.js
    Columns: Title,SourceURL,SavedFilename,Width,Height,Format,SizeKB

  Effect:
    - For each row, compute local path: `${basePath}/${SavedFilename}`
    - Update public.templates.image_url when it matches by URL (normalized) or Title
    - Update public.gifts.image_url when it matches by URL (normalized). Title fallback is optional and safe-only

  Usage:
    NEXT_PUBLIC_SUPABASE_URL=... \
    SUPABASE_SERVICE_ROLE_KEY=... \
    node scripts/update-images-from-manifest.js \
      --manifest public/cadeau-afbeeldingen/manifest.csv \
      --basePath /cadeau-afbeeldingen \
      --tables templates,gifts \
      --match both \
      --concurrency 6 \
      --dry-run 0

  Notes:
    - Requires service role key to bypass RLS for bulk updates.
    - Title matching for gifts is skipped by default unless 'match=title' or 'match=both' and uniqueness is ensured.
*/

const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

function loadEnvFilesIfNeeded(explicitPath) {
  const candidates = [];
  if (explicitPath) candidates.push(explicitPath);
  candidates.push('.env.local', '.env.development', '.env');
  for (const p of candidates) {
    try {
      if (!p) continue;
      if (!fs.existsSync(p)) continue;
      const content = fs.readFileSync(p, 'utf8');
      const lines = content.split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        let val = trimmed.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!process.env[key]) process.env[key] = val;
      }
      // Stop at first existing env file
      break;
    } catch (_) {}
  }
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
function normalizeUrl(u) {
  if (!u) return '';
  const s = String(u).trim();
  // strip query/hash for matching (e.g., Unsplash sizing params)
  return s.split('#')[0].split('?')[0];
}

function keyTitle(s) {
  return String(s || '').trim().toLowerCase();
}

async function fetchAll(admin, table, columns, pageSize = 1000) {
  let from = 0; const out = [];
  while (true) {
    const to = from + pageSize - 1;
    const { data, error } = await admin.from(table).select(columns, { count: 'exact' }).range(from, to);
    if (error) throw error;
    if (!data || data.length === 0) break;
    out.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv);
  // Load env from file if provided or common defaults
  loadEnvFilesIfNeeded(args.env);
  const manifestPath = args.manifest || args.csv;
  const basePath = args.basePath || '/cadeau-afbeeldingen';
  const tablesArg = String(args.tables || 'templates,gifts');
  const match = String(args.match || 'both'); // url|title|both
  const dryRun = String((args['dry-run'] ?? args.dryrun ?? '0')) === '1';
  const concurrency = Math.max(1, Math.min(12, Number(args.concurrency || 6)));

  if (!manifestPath) {
    console.error('Usage: --manifest path/to/manifest.csv [--basePath /cadeau-afbeeldingen] [--tables templates,gifts] [--match both] [--dry-run 0|1]');
    process.exit(1);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Missing env: NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
  }
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

  // Parse manifest
  const csv = fs.readFileSync(manifestPath, 'utf8');
  const rows = parseCSV(csv);
  if (!rows.length) { console.error('Manifest is empty'); process.exit(1); }
  const header = rows[0].map(normalizeHeader);
  const colTitle = header.findIndex(h => ['title','naam','name'].includes(h));
  const colUrl = header.findIndex(h => ['sourceurl','url','image_url','image','link'].includes(h));
  const colFile = header.findIndex(h => ['savedfilename','filename','bestand'].includes(h));
  if (colTitle < 0 || colUrl < 0 || colFile < 0) {
    console.error('Manifest must have Title, SourceURL, SavedFilename columns. Found:', header.join(','));
    process.exit(1);
  }

  const manifest = rows.slice(1).map(r => ({
    title: r[colTitle]?.trim(),
    url: r[colUrl]?.trim(),
    file: r[colFile]?.trim(),
  })).filter(r => r.title && r.url && r.file);

  // Build lookup maps
  const mapByUrl = new Map();
  for (const r of manifest) mapByUrl.set(normalizeUrl(r.url), r);
  const mapByTitle = new Map();
  const titleCounts = new Map();
  for (const r of manifest) {
    const k = keyTitle(r.title);
    titleCounts.set(k, (titleCounts.get(k) || 0) + 1);
    if (!mapByTitle.has(k)) mapByTitle.set(k, r);
  }

  const shouldUpdateTable = (name) => tablesArg.split(',').map(s => s.trim()).includes(name);
  const results = { templates: { matched: 0, updated: 0 }, gifts: { matched: 0, updated: 0 } };

  async function updateRow(table, idCol, id, newUrl) {
    if (dryRun) return { error: null };
    const { error } = await admin.from(table).update({ image_url: newUrl }).eq(idCol, id);
    return { error };
  }

  function localUrl(file) { return path.posix.join(basePath, file).replace(/\\/g, '/'); }

  // Update templates
  if (shouldUpdateTable('templates')) {
    const templates = await fetchAll(admin, 'templates', 'id,title,image_url');
    for (const t of templates) {
      const current = String(t.image_url || '');
      const norm = normalizeUrl(current);
      let m = (match === 'url' || match === 'both') ? mapByUrl.get(norm) : undefined;
      if (!m && (match === 'title' || match === 'both')) {
        const tt = keyTitle(t.title);
        if (titleCounts.get(tt) === 1) m = mapByTitle.get(tt);
      }
      if (!m) continue;
      results.templates.matched++;
      const target = localUrl(m.file);
      if (current === target) continue;
      const { error } = await updateRow('templates', 'id', t.id, target);
      if (error) {
        console.error(`templates ${t.id}: update failed →`, error.message || error);
      } else {
        results.templates.updated++;
        console.log(`templates ${t.id}: ${current} -> ${target}`);
      }
    }
  }

  // Update gifts
  if (shouldUpdateTable('gifts')) {
    const gifts = await fetchAll(admin, 'gifts', 'id,title,image_url');
    for (const g of gifts) {
      const current = String(g.image_url || '');
      const norm = normalizeUrl(current);
      let m = (match === 'url' || match === 'both') ? mapByUrl.get(norm) : undefined;
      // Avoid unsafe bulk title matching on gifts unless unique across manifest
      if (!m && (match === 'title' || match === 'both')) {
        const tt = keyTitle(g.title);
        if (titleCounts.get(tt) === 1) m = mapByTitle.get(tt);
      }
      if (!m) continue;
      results.gifts.matched++;
      const target = localUrl(m.file);
      if (current === target) continue;
      const { error } = await updateRow('gifts', 'id', g.id, target);
      if (error) {
        console.error(`gifts ${g.id}: update failed →`, error.message || error);
      } else {
        results.gifts.updated++;
        console.log(`gifts ${g.id}: ${current} -> ${target}`);
      }
    }
  }

  console.log('\nSummary:', JSON.stringify(results, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
