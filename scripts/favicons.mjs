// Downloads each space's favicon into public/favicons/ so the cards can show
// it without sending visitors to a third-party icon service.
//
//   npm run favicons            # fetch icons for spaces that don't have one yet
//   npm run favicons -- --all   # fetch them all again
//
// Writes public/favicons/<slug>.<ext> and public/favicons/index.json.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { field, listSpaceFiles, readSpace } from './lib.mjs';

const OUT = path.resolve('public/favicons');
const INDEX = path.join(OUT, 'index.json');
const all = process.argv.includes('--all');
const UA = 'hackspace.ca favicon fetcher (+https://hackspace.ca/about/)';
const TYPES = { 'image/png': 'png', 'image/svg+xml': 'svg', 'image/x-icon': 'ico', 'image/vnd.microsoft.icon': 'ico', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };
const MAX_BYTES = 200_000;
// Sites that host many spaces: their icon would be the host's logo, not the space's.
const SHARED_HOSTS = ['vancouver.ca', 'burnaby.ca', 'calgary.ca', 'montreal.ca', 'linktr.ee', 'wiki.hackerspaces.org', 'directory.arca.art'];

const get = (url) => fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(15_000) });

/** Icon links in the page, best first: big PNG/SVG icons, then any icon, then /favicon.ico. */
function iconCandidates(html, base) {
  const links = [];
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0];
    const rel = tag.match(/\brel\s*=\s*["']?([^"'>]+)/i)?.[1]?.toLowerCase() ?? '';
    const href = tag.match(/\bhref\s*=\s*["']?([^"'\s>]+)/i)?.[1];
    if (!href || !/(^|\s)(icon|apple-touch-icon)(\s|$)/.test(rel)) continue;
    const size = Number(tag.match(/\bsizes\s*=\s*["']?(\d+)/i)?.[1] ?? (rel.includes('apple') ? 180 : 16));
    const svg = /\.svg(\?|$)/i.test(href) || /image\/svg/i.test(tag);
    try { links.push({ url: new URL(href.replace(/&amp;/g, '&'), base).href, score: svg ? 1000 : size }); } catch {}
  }
  links.sort((a, b) => b.score - a.score);
  const host = new URL(base).hostname;
  return [
    ...links.map((l) => l.url),
    new URL('/favicon.ico', base).href,
    // Last resort when a site blocks scripts or is slow: public favicon
    // caches. Only this script calls them, never a visitor's browser.
    `https://icons.duckduckgo.com/ip3/${host}.ico`,
    `https://www.google.com/s2/favicons?domain=${host}&sz=64`,
  ];
}

async function fetchIcon(website) {
  let html = '', base = website;
  try {
    const res = await get(website);
    base = res.url || website;
    if (res.ok) html = await res.text();
  } catch {}
  for (const url of iconCandidates(html, base)) {
    try {
      const res = await get(url);
      if (!res.ok) continue;
      const type = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
      const ext = TYPES[type] ?? (url.match(/\.(png|svg|ico|jpg|gif|webp)(\?|$)/i)?.[1]?.toLowerCase());
      if (!ext) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 50 || buf.length > MAX_BYTES) continue;
      if (ext === 'svg' && /<script|on\w+\s*=/i.test(buf.toString('utf8'))) continue; // never ship active SVG
      return { buf, ext };
    } catch {}
  }
  return undefined;
}

await mkdir(OUT, { recursive: true });
const index = existsSync(INDEX) ? JSON.parse(await readFile(INDEX, 'utf8')) : {};
let got = 0, missed = [];
console.log('Fetching favicons. This takes a minute or two.');
for (const file of await listSpaceFiles()) {
  const slug = path.basename(file, '.md');
  if (!all && index[slug] && existsSync(path.join(OUT, index[slug]))) continue;
  const website = field((await readSpace(file)).frontMatter, 'website');
  if (!website) continue;
  if (SHARED_HOSTS.some((h) => new URL(website).hostname.replace(/^www\./, '').endsWith(h))) continue;
  const icon = await fetchIcon(website);
  if (!icon) { missed.push(slug); continue; }
  const name = `${slug}.${icon.ext}`;
  await writeFile(path.join(OUT, name), icon.buf);
  index[slug] = name;
  got++;
  console.log(`✓ ${slug}`);
}
await writeFile(INDEX, JSON.stringify(Object.fromEntries(Object.entries(index).sort()), null, 2) + '\n');
console.log(`\n${got} favicons saved.${missed.length ? ` No icon found for: ${missed.join(', ')}` : ''}`);
