// Adds `geo` to spaces that have no coordinates, and upgrades spaces that
// only have city-centre coordinates (`geo_precision: city`) but do have a
// street address. Uses OpenStreetMap Nominatim (max 1 request per second,
// per its usage policy). Falls back to the city centre.
//
//   npm run geocode            # fill in missing coordinates
//   npm run geocode -- --dry   # show what would change
import { writeFile } from 'node:fs/promises';
import { field, listSpaceFiles, readSpace } from './lib.mjs';

const DRY = process.argv.includes('--dry');
const UA = 'hackspace.ca directory geocoder (https://hackspace.ca)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function lookup(q) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ca&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  await sleep(1100);
  if (!res.ok) throw new Error(`Nominatim ${res.status} for ${q}`);
  const [hit] = await res.json();
  return hit ? { lat: +(+hit.lat).toFixed(5), lng: +(+hit.lon).toFixed(5) } : undefined;
}

let changed = 0;
for (const file of await listSpaceFiles()) {
  const { text, frontMatter } = await readSpace(file);
  const address = field(frontMatter, 'address');
  const hasGeo = /^geo:/m.test(frontMatter);
  if (hasGeo && (field(frontMatter, 'geo_precision') !== 'city' || !address)) continue;
  const city = field(frontMatter, 'city');
  const province = field(frontMatter, 'province');
  let geo, precision;
  if (address) { geo = await lookup(address); precision = 'address'; }
  if (!geo && !hasGeo && city) { geo = await lookup(`${city}, ${province}, Canada`); precision = 'city'; }
  if (!geo) { console.warn(`no match: ${file}`); continue; }
  const line = `geo: { lat: ${geo.lat}, lng: ${geo.lng} }\ngeo_precision: "${precision}"`;
  const withoutGeo = text.replace(/^geo:.*\r?\n/m, '').replace(/^geo_precision:.*\r?\n/m, '');
  const updated = withoutGeo.replace(/^(city:.*\r?\n(?:region:.*\r?\n)?(?:address:.*\r?\n)?)/m, `$1${line}\n`);
  console.log(`${precision.padEnd(7)} ${geo.lat}, ${geo.lng}  ${file}`);
  if (!DRY && updated !== text) { await writeFile(file, updated); changed++; }
}
console.log(DRY ? 'dry run, nothing written' : `${changed} files updated`);
