import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(price: number): string {
  return new Intl.NumberFormat('nl-NL', {
    style: 'currency',
    currency: 'EUR',
  }).format(price);
}

export function formatDate(date: string): string {
  try {
    const formatter = new Intl.DateTimeFormat('nl-NL', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });

    const safeDate = new Date(`${date}T00:00:00Z`);
    return formatter.format(safeDate);
  } catch (error) {
    console.error('Failed to format date', error);
    return date;
  }
}

export function generateRegistrySlug(partner1: string, partner2: string): string {
  const cleanName1 = partner1.toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanName2 = partner2.toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${cleanName1}-en-${cleanName2}`;
}

// Create a URL-friendly slug from a string (e.g., gift titles)
export function slugify(input: string): string {
  if (!input) return '';
  return input
    .toString()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // remove diacritics
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-') // non-alphanumeric to dashes
    .replace(/^-+|-+$/g, '') // trim dashes
    .replace(/--+/g, '-'); // collapse
}
