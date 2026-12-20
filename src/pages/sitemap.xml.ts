// Every page: the map, the static pages, the province and city pages, and one
// page per space (with the date it was last checked).
import type { APIRoute } from 'astro';
import { getSpaces } from '../lib/spaces';
import { cityAreas, listed, provinceAreas, spacePagePath } from '../lib/seo';

const PAGES = ['/', '/resources/', '/about/', '/add/'];
const day = (d?: Date) => d?.toISOString().slice(0, 10);

export const GET: APIRoute = async ({ site }) => {
  const spaces = await getSpaces();
  const entries: { path: string; lastmod?: string }[] = [
    ...PAGES.map((path) => ({ path })),
    ...provinceAreas(spaces).map((a) => ({ path: a.path })),
    ...cityAreas(spaces).map((a) => ({ path: a.path })),
    ...listed(spaces).map((s) => ({ path: spacePagePath(s), lastmod: day(s.data.last_verified ?? s.data.added) })),
  ];
  const urls = entries
    .map((e) => `  <url><loc>${new URL(e.path, site)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}</url>`)
    .join('\n');
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
};
