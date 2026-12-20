// Search engine helpers: area pages (provinces and cities), plain-text
// descriptions and schema.org JSON-LD. Everything here is worked out from the
// space files at build time.
import { ACCESS, EQUIPMENT, KINDS, PROVINCES, type Province } from './taxonomy';
import { faviconUrl, googleMapsUrl, spaceSlug, type Space } from './spaces';

export const SITE = 'https://hackspace.ca';

/** "Montréal" -> "montreal", "St. John's" -> "st-johns" */
export const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Spaces that get their own page and schema.org entry: everything but warning cards. */
export const listed = (spaces: Space[]) => spaces.filter((s) => !s.data.warning);

export const spacePagePath = (s: Space) => `/spaces/${spaceSlug(s)}/`;
export const provincePath = (p: Province) => `/${p.toLowerCase()}/`;
export const cityPath = (p: Province, city: string) => `/${p.toLowerCase()}/${slugify(city)}/`;

/** A city gets its own page once it has this many listed spaces. */
export const CITY_MIN = 3;

export interface Area {
  path: string;
  name: string;
  /** "Vancouver, BC" or "British Columbia" */
  fullName: string;
  province: Province;
  city?: string;
  spaces: Space[];
}

export function provinceAreas(spaces: Space[]): Area[] {
  const out: Area[] = [];
  for (const p of Object.keys(PROVINCES) as Province[]) {
    const here = listed(spaces).filter((s) => s.data.province === p);
    if (here.length) out.push({ path: provincePath(p), name: PROVINCES[p], fullName: PROVINCES[p], province: p, spaces: here });
  }
  return out;
}

export function cityAreas(spaces: Space[]): Area[] {
  const groups = new Map<string, Space[]>();
  for (const s of listed(spaces)) {
    if (!s.data.city) continue;
    const key = `${s.data.province}|${s.data.city}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups.entries()]
    .filter(([, list]) => list.length >= CITY_MIN)
    .map(([key, list]) => {
      const [p, city] = key.split('|') as [Province, string];
      return { path: cityPath(p, city), name: city, fullName: `${city}, ${p}`, province: p, city, spaces: list };
    })
    .sort((a, b) => b.spaces.length - a.spaces.length || a.name.localeCompare(b.name, 'en-CA'));
}

/** Markdown body as plain text: links keep their words, formatting goes. */
export const plainText = (md = '') =>
  md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Cut to about n characters on a word boundary. */
export const clip = (s: string, n = 155) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 1)).replace(/[,.;:]$/, '') + '…');

/** "3 makerspaces, 2 tool libraries" style summary of the kinds in a list. */
export function kindSummary(spaces: Space[], limit = Infinity) {
  const n = new Map<string, number>();
  for (const s of spaces) n.set(s.data.kinds[0], (n.get(s.data.kinds[0]) ?? 0) + 1);
  return [...n.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([k, c]) => `${c} ${KINDS[k as keyof typeof KINDS].toLowerCase()}${c > 1 && !KINDS[k as keyof typeof KINDS].endsWith('s') ? 's' : ''}`.replace(/ys$/, 'ies').replace(/(ch|sh)s$/, '$1es'))
    .join(', ');
}

/** schema.org Place for one space. */
export function placeLd(s: Space) {
  const d = s.data;
  const url = new URL(spacePagePath(s), SITE).href;
  const sameAs = [d.website, ...Object.values(d.socials)].filter(Boolean);
  return {
    '@type': 'Place',
    '@id': `${url}#place`,
    name: d.name,
    url,
    description: plainText(s.body),
    address: {
      '@type': 'PostalAddress',
      ...(d.address && { streetAddress: d.address }),
      ...(d.city && { addressLocality: d.city }),
      addressRegion: d.province,
      addressCountry: 'CA',
    },
    ...(d.geo && { geo: { '@type': 'GeoCoordinates', latitude: d.geo.lat, longitude: d.geo.lng } }),
    ...(sameAs.length && { sameAs }),
    hasMap: googleMapsUrl(s),
    ...(faviconUrl(s) && { logo: new URL(faviconUrl(s)!, SITE).href }),
    ...(d.access.length && { publicAccess: d.access.some((a) => a === 'public-drop-in' || a === 'open-night') }),
    ...(d.cost && { isAccessibleForFree: d.cost === 'free' }),
    ...((d.equipment.length || d.access.length) && {
      amenityFeature: [
        ...d.equipment.map((e) => ({ '@type': 'LocationFeatureSpecification', name: EQUIPMENT[e], value: true })),
        ...d.access.map((a) => ({ '@type': 'LocationFeatureSpecification', name: ACCESS[a], value: true })),
      ],
    }),
    keywords: d.kinds.map((k) => KINDS[k]).join(', '),
    ...(d.status === 'closed' && { additionalProperty: { '@type': 'PropertyValue', name: 'status', value: 'Closed' } }),
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: new URL(it.path, SITE).href })),
  };
}

export function itemListLd(name: string, spaces: Space[]) {
  return {
    '@type': 'ItemList',
    name,
    numberOfItems: spaces.length,
    itemListElement: spaces.map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: new URL(spacePagePath(s), SITE).href, name: s.data.name })),
  };
}

export const WEBSITE_LD = {
  '@type': 'WebSite',
  '@id': `${SITE}/#website`,
  name: 'Hackspace.ca',
  url: `${SITE}/`,
  description: 'A community-edited directory of hackerspaces, makerspaces, fab labs, tool libraries and other creative spaces across Canada.',
  inLanguage: 'en-CA',
  license: 'https://creativecommons.org/publicdomain/zero/1.0/',
};

/** Wrap one or more schema.org nodes for a <script type="application/ld+json">. */
export const ldJson = (...nodes: object[]) =>
  JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');

/** Straight-line distance in kilometres between two spaces, or Infinity if either has no location. */
export function distanceKm(a: Space, b: Space) {
  const p = a.data.geo, q = b.data.geo;
  if (!p || !q) return Infinity;
  const rad = Math.PI / 180;
  const h = Math.sin(((q.lat - p.lat) * rad) / 2) ** 2 + Math.cos(p.lat * rad) * Math.cos(q.lat * rad) * Math.sin(((q.lng - p.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** schema.org WebPage for a space's own page: what it is about and when it was last checked. */
export function spacePageLd(s: Space) {
  const url = new URL(spacePagePath(s), SITE).href;
  return {
    '@type': 'WebPage',
    '@id': url,
    url,
    name: s.data.name,
    isPartOf: { '@id': `${SITE}/#website` },
    about: { '@id': `${url}#place` },
    ...(s.data.last_verified && { dateModified: s.data.last_verified.toISOString().slice(0, 10) }),
    datePublished: s.data.added.toISOString().slice(0, 10),
    inLanguage: 'en-CA',
  };
}
