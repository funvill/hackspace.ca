import type { APIRoute } from 'astro';
import { getSpaces, spaceSlug, spaceUrl } from '../lib/spaces';

// The whole directory as CC0 JSON, for the map and for anyone who wants to reuse it.
export const GET: APIRoute = async () => {
  const spaces = await getSpaces();
  const out = spaces.map((s) => ({
    slug: spaceSlug(s),
    url: spaceUrl(s),
    ...s.data,
    description: s.body?.trim() ?? '',
  }));
  return new Response(JSON.stringify(out, null, 2), { headers: { 'Content-Type': 'application/json' } });
};
