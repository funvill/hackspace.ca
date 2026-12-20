// Finds candidate creative spaces in open data sources and writes the ones
// we don't list yet to leads/discover.csv for a person to review.
//
// Nothing here is added to the directory automatically. These sources are
// leads only: OpenStreetMap is ODbL, which doesn't fit our CC0 data, so a
// moderator checks each lead on the space's own website and writes the entry
// in their own words.
//
//   npm run discover                 # all sources
//   npm run discover -- osm          # just one: osm, wikidata, fablabs, rcaaq
import { mkdir, readFile, writeFile } from 'node:fs/promises';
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

// Public Overpass servers; if one can't be reached, the next is tried.
// (overpass.kumi.systems now redirects to private.coffee, so it's left out.)
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

async function osm() {
  // One query per filter: a single query for all of Canada times out.
  // Canada's boundary relation is 1428125; areas add 3600000000.
  const out = [];
  for (const [kind, filter] of OSM_FILTERS) {
    const query = `[out:json][timeout:180];area(id:3601428125)->.ca;${filter}(area.ca);out center tags;`;
    let elements;
    for (let attempt = 1; attempt <= OVERPASS.length && !elements; attempt++) {
      const server = OVERPASS[attempt - 1];
      try {
        const res = await fetch(server, {
          method: 'POST',
          headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'data=' + encodeURIComponent(query),
          signal: AbortSignal.timeout(240_000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        // Overpass reports server errors as an XML or HTML page, even with out:json.
        if (!text.trimStart().startsWith('{')) {
          const why = text.match(/Error<\/strong>:\s*([^<]+)/)?.[1] ?? text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 120);
          throw new Error(`server error: ${why.trim()}`);
        }
        ({ elements } = JSON.parse(text));
      } catch (e) {
        console.warn(`  osm ${kind}: ${new URL(server).host} failed (${e.cause?.code ?? e.message})`);
        await new Promise((r) => setTimeout(r, 3_000));
      }
    }
    if (!elements) continue;
    console.log(`  osm ${kind}: ${elements.length}`);
    for (const e of elements) {
      const t = e.tags ?? {};
      if (!t.name) continue;
      out.push({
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
      });
    }
    await new Promise((r) => setTimeout(r, 5_000)); // be polite to the public server
  }
  return out;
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
const norm = (s) => s.replace(/\([^)]*\)/g, '').replace(/^the\s+/i, '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const known = { names: new Set(), hosts: new Set() };
for (const file of await listSpaceFiles()) {
  const { frontMatter } = await readSpace(file);
  known.names.add(norm(field(frontMatter, 'name') ?? ''));
  const h = host(field(frontMatter, 'website') ?? '');
  if (h) known.hosts.add(h);
}
const SHARED = new Set(['facebook.com', 'instagram.com', 'linktr.ee', 'vancouver.ca', 'calgary.ca', 'toronto.ca', 'montreal.ca', 'ottawa.ca']);
// Leads a moderator already checked and turned down (schools, closed,
// businesses...). One per line: a name or a source ref URL; # starts a comment.
const ignored = new Set(
  (await readFile('scripts/discover-ignore.txt', 'utf8').catch(() => ''))
    .split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter(Boolean)
    .map((l) => (l.startsWith('http') ? l : norm(l))),
);
// Arts centres in OSM are mostly stages and galleries; these names almost
// never have studios people can use.
const VENUE = /theat(re|er)|théâtre|concert|auditorium|hall\b|church|église|chapel|chapelle|dance|danse|music|musique|museum|musée|selfie|lodge|event centre|performing arts|circus|cirque|\bsalle\b|maison de la culture|^(?!.*arts? cent).*\bgall?er(y|ie)\b|galerie/i;
// OSM "studio" is mostly broadcasters, film stages and recording studios.
// Co-ops and collectives are kept: some film co-ops lend gear to members.
const MEDIA = /radio|\bfm\b|\d+\.\d|\btv\b|tfo|ctv|cbc|zoomer|film|cin[ée]|motion picture|\bstages?\b|music|musique|audio|sound|record|rehears|production|media|m[ée]dia|broadcast|t[ée]l[ée]vision|visual effects|\bfx\b|animation|cartoon|podcast|dance|acting|back ?lot|warehouse|building \d|ultrasound|\bmels\b|circus/i;
const COLLECTIVE = /co-?op|coop[ée]rative|collective/i;
// Paint-your-own pottery cafés.
const PAINT_YOUR_OWN = /paint your own|crock a doodle|color me mine|colour time|caf[ée]/i;
const isNoise = (l) => l.source.startsWith('osm') && (
  (l.kind === 'arts centre' && VENUE.test(l.name)) ||
  (l.kind === 'studio' && MEDIA.test(l.name) && !COLLECTIVE.test(l.name)) ||
  (l.kind === 'pottery studio' && PAINT_YOUR_OWN.test(l.name)));
const isKnown = (l) => isNoise(l) || ignored.has(l.ref) || ignored.has(norm(l.name)) || known.names.has(norm(l.name)) || (host(l.website) && !SHARED.has(host(l.website)) && known.hosts.has(host(l.website)));

// The Quebec association of artist-run centres publishes its members as
// CC0 open data. Many are galleries only, so each still needs checking for
// studios or equipment people can use.
const RCAAQ_CSV = 'https://www.donneesquebec.ca/recherche/dataset/c25ecf68-0af3-4222-b015-f8ed7bfac1d1/resource/7edf8ce0-6d1c-4b54-b210-40f479921c97/download/centres_artistes_autogeres_qc_2023_2024.csv';

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.replace(/^\uFEFF/, '').trim(), (r[i] ?? '').trim()])));
}

async function rcaaq() {
  const res = await fetch(RCAAQ_CSV, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Données Québec ${res.status}`);
  return parseCsv(await res.text()).map((r) => ({
    source: 'rcaaq',
    kind: 'artist-run centre',
    name: r.Organisme,
    city: r.Ville,
    province: r.Province,
    address: [r.Adresse, r.Code_postal].filter(Boolean).join(', '),
    website: r.Site_Internet,
    lat: r.Latitude,
    lng: r.Longitude,
    ref: 'https://donneesquebec.ca/recherche/dataset/centres-artistes-autogeres-quebec',
  }));
}

const sources = { osm, wikidata, fablabs, rcaaq };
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
