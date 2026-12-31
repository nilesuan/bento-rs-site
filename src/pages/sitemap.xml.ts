import { pages } from '../lib/catalog';
import { site, href } from '../lib/source';
export function GET() {
  const routes = ['/', ...pages.map(p => href(p.slug))];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes.map(path => `  <url><loc>${site}${path}</loc></url>`).join('\n')}
</urlset>`, { headers: { 'Content-Type': 'application/xml' } });
}
