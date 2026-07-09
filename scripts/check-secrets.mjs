#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const TEXT_EXTENSIONS = new Set([
  '.cjs',
  '.css',
  '.env',
  '.html',
  '.js',
  '.json',
  '.jsx',
  '.md',
  '.mjs',
  '.sql',
  '.ts',
  '.tsx',
  '.txt',
  '.yaml',
  '.yml',
]);

const SECRET_PATTERNS = [
  { name: 'Stripe secret key', regex: /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/g },
  { name: 'Stripe webhook secret', regex: /\bwhsec_[A-Za-z0-9]{16,}\b/g },
  { name: 'Supabase/Postgres URL with password', regex: /\bpostgres(?:ql)?:\/\/[^:\s/]+:[^@\s]+@[^/\s]+\/[^\s'"`<>]+/g },
  { name: 'Resend API key', regex: /\bre_[A-Za-z0-9]{20,}\b/g },
  { name: 'JWT with service_role payload', regex: /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, validate: isServiceRoleJwt },
];

const candidateFiles = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);

const findings = [];

for (const file of candidateFiles) {
  if (isEnvFile(file)) {
    findings.push({ file, name: 'Tracked environment file', line: 1 });
    continue;
  }

  if (!shouldScan(file)) continue;

  let content = '';
  try {
    content = readFileSync(file, 'utf8');
  } catch {
    continue;
  }

  for (const pattern of SECRET_PATTERNS) {
    pattern.regex.lastIndex = 0;
    for (const match of content.matchAll(pattern.regex)) {
      if (pattern.validate && !pattern.validate(match[0])) continue;
      findings.push({
        file,
        name: pattern.name,
        line: lineForIndex(content, match.index ?? 0),
      });
    }
  }
}

if (findings.length > 0) {
  console.error('Potential secrets or unsafe artifacts found in tracked files:');
  for (const finding of findings) {
    console.error(`- ${finding.name}: ${finding.file}:${finding.line}`);
  }
  process.exit(1);
}

console.log('No high-confidence secrets found in tracked files or untracked commit candidates.');

function shouldScan(file) {
  const name = file.split(/[\\/]/).pop() ?? '';
  if (name === '.env.example') return true;

  const lower = file.toLowerCase();
  const dot = lower.lastIndexOf('.');
  if (dot === -1) return false;
  return TEXT_EXTENSIONS.has(lower.slice(dot));
}

function isEnvFile(file) {
  const name = file.split(/[\\/]/).pop() ?? '';
  if (name === '.env.example') return false;
  return name === '.env' || name.startsWith('.env.');
}

function lineForIndex(content, index) {
  return content.slice(0, index).split('\n').length;
}

function isServiceRoleJwt(token) {
  const [, payload] = token.split('.');
  try {
    const json = JSON.parse(Buffer.from(toBase64(payload), 'base64').toString('utf8'));
    return json?.role === 'service_role';
  } catch {
    return false;
  }
}

function toBase64(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4;
  return padding ? normalized + '='.repeat(4 - padding) : normalized;
}
