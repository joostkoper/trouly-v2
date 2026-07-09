import type { NextConfig } from 'next';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
let supabaseHost: string | undefined;
try {
  supabaseHost = supabaseUrl ? new URL(supabaseUrl).hostname : undefined;
} catch {}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.pexels.com', pathname: '/**' },
      { protocol: 'https', hostname: 'images.unsplash.com', pathname: '/**' },
      ...(supabaseHost ? [{ protocol: 'https', hostname: supabaseHost, pathname: '/**' } as const] : []),
    ],
    formats: ['image/avif', 'image/webp'],
    // Required starting in Next.js 16 when using <Image quality={...}>
    qualities: [85],
    deviceSizes: [
      640, // sm
      768, // md
      1024, // lg
      1280, // xl
      1536, // 2xl
      1920,
      2560,
    ],
  },
  async rewrites() {
    return [
      // Internal route cleanups (non-blog)
      {
        source: '/gifts/:id/:slug/edit',
        destination: '/gifts/:id/edit',
      },
      {
        source: '/registry/:id',
        destination: '/registry/[id]',
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/overview',
        destination: '/dashboard',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
