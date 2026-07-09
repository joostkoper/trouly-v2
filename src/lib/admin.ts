export function getAdminEmails(): string[] {
  const raw = (process.env.NEXT_PUBLIC_ADMIN_EMAILS || '').toLowerCase();
  return raw.split(',').map((s) => s.trim()).filter(Boolean);
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const list = getAdminEmails();
  const norm = String(email).toLowerCase();
  return list.includes(norm);
}

// Server-only helpers (prefer these in server components / API routes)
export function getAdminEmailsServer(): string[] {
  const raw = (process.env.ADMIN_EMAILS || process.env.NEXT_PUBLIC_ADMIN_EMAILS || '').toLowerCase();
  return raw.split(',').map((s) => s.trim()).filter(Boolean);
}

export function isAdminEmailServer(email?: string | null): boolean {
  if (!email) return false;
  const list = getAdminEmailsServer();
  const norm = String(email).toLowerCase();
  return list.includes(norm);
}
