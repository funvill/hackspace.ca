// Finds candidate creative spaces in open data sources and writes the ones
// we don't list yet to leads/discover.csv for a person to review.
//
// Nothing here is added to the directory automatically. These sources are
// leads only: OpenStreetMap is ODbL, which doesn't fit our CC0 data, so a
// moderator checks each lead on the space's own website and writes the entry
// in their own words.
//
//   npm run discover                 # all sources
//   npm run discover -- osm          # just one: osm, wikidata, fablabs
import { mkdir, writeFile } from 'node:fs/promises';
import { field, listSpaceFiles, readSpace } from './lib.mjs';

const UA = 'hackspace.ca directory lead finder (https://hackspace.ca)';
const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const want = (s) => only.length === 0 || only.includes(s);

// OpenStreetMap tags that usually mean a place where people make things.
const OSM_FILTERS = [
  ['hackerspace', 'nwr["leisure"="hackerspace"]'],
  ['maker name', 'nwr["name"~"maker ?space|fab ?lab|hack ?(space|lab)|tool library|outil",i]'],
  ['arts centre', 'nwr["amenity"="arts_centre"]'],
  ['DIY bike shop', 'nwr["service:bicycle:diy"="yes"]'],
  ['tool library', 'nwr["amenity"="tool_library"]'],
  ['repair café', 'nwr["repair_cafe"="yes"]'],
  ['pottery studio', 'nwr["craft"="pottery"]'],
  ['studio', 'nwr["amenity"="studio"]["studio"!~"radio|television|audio|recording"]'],
];

async function osm() {
  // Canada's boundary relation is 1428125; areas add 3600000000.
  const parts = OSM_FILTERS.map(([, f]) => `${f}(area.ca);`).join('');
  const query = `[out:json][timeout:300];area(id:3601428125)->.ca;(${parts});out center tags;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(query),
  });
  if (!res.ok) throw new Error(`Overpass ${res.status}`);
  const { elements } = await res.json();
  return elements
    .filter((e) => e.tags?.name)
    .map((e) => {
      const t = e.tags;
      const kind = OSM_FILTERS.find(([, f]) => matches(t, f))?.[0] ?? 'other';
      return {
        source: 'osm',
        kind,
        name: t.name,
        city: t['addr:city'] ?? '',
        province: t['addr:province'] ?? t['addr:state'] ?? '',
        address: [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '),
        website: t.website ?? t['contact:website'] ?? t.url ?? '',
        lat: e.lat ?? e.center?.lat ?? '',
        lng: e.lon ?? e.center?.lon ?? '',
        ref: `https://www.openstreetmap.org/${e.type}/${e.id}`,
      };
    });
}

// Rough client-side check of which filter an element came from.
function matches(tags, filter) {
  for (const [, k, op, v] of filter.matchAll(/\["([^"]+)"(!?[=~])"([^"]+)"(?:,i)?\]/g)) {
    const val = tags[k];
    if (op === '=' && val !== v) return false;
    if (op === '~' && !(val && new RegExp(v, 'i').test(val))) return false;
    if (op === '!~' && val && new RegExp(v, 'i').test(val)) return false;
  }
  return true;
}

// Wikidata is CC0. Types are looked up by English label so the query
// doesn't depend on remembering item ids.
const WIKIDATA_TYPES = ['hackerspace', 'makerspace', 'fab lab', 'artist-run centre', 'arts centre', 'tool library', 'community workshop', 'printmaking studio'];

async function wikidata() {
  const labels = WIKIDATA_TYPES.map((l) => `"${l}"@en`).join(' ');
  const sparql = `
    SELECT DISTINCT ?item ?itemLabel ?typeLabel ?cityLabel ?website ?coord WHERE {
      VALUES ?label { ${labels} }
      ?type rdfs:label ?label .
      ?item wdt:P31/wdt:P279* ?type ; wdt:P17 wd:Q16 .
      OPTIONAL { ?item wdt:P131 ?city }
      OPTIONAL { ?item wdt:P856 ?website }
      OPTIONAL { ?item wdt:P625 ?coord }
      FILTER NOT EXISTS { ?item wdt:P576 ?dissolved }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en,fr". }
    }`;
  const res = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(sparql), {
    headers: { 'User-Agent': UA, Accept: 'application/sparql-results+json' },
  });
  if (!res.ok) throw new Error(`Wikidata ${res.status}`);
  const { results } = await res.json();
  return results.bindings.map((b) => {
    const [lng, lat] = (b.coord?.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/) ?? []).slice(1);
    return {
      source: 'wikidata',
      kind: b.typeLabel?.value ?? '',
      name: b.itemLabel.value,
      city: b.cityLabel?.value ?? '',
      province: '',
      address: '',
      website: b.website?.value ?? '',
      lat: lat ?? '',
      lng: lng ?? '',
      ref: b.item.value,
    };
  });
}

async function fablabs() {
  const res = await fetch('https://api.fablabs.io/0/labs.json', { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`fablabs.io ${res.status}`);
  const labs = await res.json();
  return labs
    .filter((l) => (l.country_code ?? '').toLowerCase() === 'ca' && l.activity_status !== 'closed')
    .map((l) => ({
      source: 'fablabs.io',
      kind: `fab lab (${l.activity_status ?? 'unknown'})`,
      name: l.name,
      city: l.city ?? '',
      province: l.county ?? '',
      address: l.address_1 ?? '',
      website: (l.links ?? []).map((x) => x.url).find(Boolean) ?? '',
      lat: l.latitude ?? '',
      lng: l.longitude ?? '',
      ref: `https://www.fablabs.io/labs/${l.slug}`,
    }));
}

// What we already list, to skip known spaces.
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const known = { names: new Set(), hosts: new Set() };
for (const file of await listSpaceFiles()) {
  const { frontMatter } = await readSpace(file);
  known.names.add(norm(field(frontMatter, 'name') ?? ''));
  const h = host(field(frontMatter, 'website') ?? '');
  if (h) known.hosts.add(h);
}
const SHARED = new Set(['facebook.com', 'instagram.com', 'linktr.ee', 'vancouver.ca', 'calgary.ca', 'toronto.ca', 'montreal.ca', 'ottawa.ca']);
const isKnown = (l) => known.names.has(norm(l.name)) || (host(l.website) && !SHARED.has(host(l.website)) && known.hosts.has(host(l.website)));

const sources = { osm, wikidata, fablabs };
const leads = [];
for (const [name, fn] of Object.entries(sources)) {
  if (!want(name)) continue;
  try {
    const found = await fn();
    const fresh = found.filter((l) => !isKnown(l));
    console.log(`${name.padEnd(9)} ${found.length} found, ${fresh.length} not listed yet`);
    leads.push(...fresh);
  } catch (e) {
    console.warn(`${name}: ${e.message}`);
  }
}

// One row per place: merge duplicates across sources by name.
const seen = new Map();
for (const l of leads) {
  const k = norm(l.name);
  if (seen.has(k)) seen.get(k).source += ` ${l.source}`;
  else seen.set(k, { ...l });
}
const rows = [...seen.values()].sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
const cols = ['source', 'kind', 'name', 'city', 'province', 'address', 'website', 'lat', 'lng', 'ref'];
const csv = (v) => `"${String(v).replace(/"/g, '""')}"`;
await mkdir('leads', { recursive: true });
await writeFile('leads/discover.csv', [cols.join(','), ...rows.map((r) => cols.map((c) => csv(r[c])).join(','))].join('\n') + '\n');
console.log(`${rows.length} leads written to leads/discover.csv`);
