# feat(blog): single app-route proxy + remove rewrites + robots.txt

This PR:

- Serves https://blog.trouly.nl under https://www.trouly.nl/blog via a single App Route proxy
- Removes all /blog rewrites from Next config and Vercel config (App Route handles everything)
- Preserves streaming for non-HTML assets
- Injects <base href="/blog/"> and rewrites root-relative links in HTML
- Remaps upstream redirects to remain under /blog on www.trouly.nl
- Proxies /blog/robots.txt and /blog/*sitemap*.xml; rewrites <loc> entries to https://www.trouly.nl/blog/...
- Adds public/robots.txt pointing to https://www.trouly.nl/blog/sitemap_index.xml
- Ensures UI links point to /blog

Files changed:
- src/app/blog/[[...path]]/route.ts (new proxy: HTML rewrite, redirects, sitemaps, robots)
- next.config.ts (removed /blog rewrites, kept non-blog routes)
- vercel.json (removed /blog rewrite; preserved other settings)
- public/robots.txt (new)

Acceptance criteria mapping:
- /blog and /blog/<any> serve content from https://blog.trouly.nl/<any> [route.ts]
- No /blog rewrites in next.config.* or vercel.json [diff]
- Non-HTML assets stream unchanged [route.ts]
- HTML gets <base href="/blog/"> and root-relative links rewritten [route.ts]
- Upstream redirects remapped to /blog path [route.ts]
- /blog/robots.txt and /blog/*sitemap*.xml work; <loc> hostnames rewritten [route.ts]
- public/robots.txt exists and references main blog sitemap [public/robots.txt]
- Footer links to /blog [src/components/layout/footer.tsx]

Ops notes:
- DNS: blog.trouly.nl delegated, A @ → 35.214.208.5 (confirmed)
- SSL: blog.trouly.nl via Let’s Encrypt (active)
- Optional (WordPress): add MU-plugin to set canonical to https://www.trouly.nl/blog/... and set X-Robots-Tag: noindex, follow on subdomain.

Next steps:
- Merge and deploy. Validate /blog, /blog/robots.txt, and /blog/sitemap_index.xml. Confirm redirects stay under /blog.
