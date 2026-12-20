// llms.txt (https://llmstxt.org): a plain-text guide to the site for AI tools.
import type { APIRoute } from 'astro';
import { getSpaces } from '../lib/spaces';
import { cityAreas, listed, provinceAreas } from '../lib/seo';

export const GET: APIRoute = async ({ site }) => {
  const spaces = listed(await getSpaces());
  const url = (p: string) => new URL(p, site).href;
  const lines = [
    '# Hackspace.ca',
    '',
    `> A community-edited directory of ${spaces.length} hackerspaces, makerspaces, fab labs, library makerspaces, tool libraries, repair cafés, bike co-ops, community shops and artist studios across Canada. Every edit is reviewed by a person. All listings are CC0 (public domain): reuse them freely.`,
    '',
    'Each listing has the space\'s name, kind, city and province, a short description, and where known its street address, coordinates, website, social links, equipment, access (drop-in, membership, classes), cost, and the date a person last verified it.',
    '',
    '## Data',
    '',
    `- [All spaces as JSON](${url('/spaces.json')}): the full directory, one object per space, CC0`,
    `- [Source on GitHub](https://github.com/funvill/hackspace.ca): one markdown file per space`,
    '',
    '## Pages',
    '',
    `- [Map and directory](${url('/')}): every space on one page, with search and tag filters`,
    `- [About](${url('/about/')}): how listings are kept up to date, and what the kinds of space mean`,
    `- [Resources](${url('/resources/')}): guides for people who run, start or visit a creative space`,
    `- [Add or update a space](${url('/add/')})`,
    '',
    '## Provinces and territories',
    '',
    ...provinceAreas(spaces).map((a) => `- [${a.name}](${url(a.path)}): ${a.spaces.length} spaces`),
    '',
    '## Cities',
    '',
    ...cityAreas(spaces).map((a) => `- [${a.fullName}](${url(a.path)}): ${a.spaces.length} spaces`),
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
