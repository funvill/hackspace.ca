// Minimal front matter helpers for the maintenance scripts (no dependencies).
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

export const SPACES_DIR = path.resolve('src/content/spaces');

export async function listSpaceFiles(dir = SPACES_DIR) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listSpaceFiles(p)));
    else if (entry.name.endsWith('.md')) out.push(p);
  }
  return out.sort();
}

/** Returns { text, frontMatter, body } where frontMatter is the raw YAML text. */
export async function readSpace(file) {
  const text = await readFile(file, 'utf8');
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error(`${file}: no front matter`);
  return { text, frontMatter: m[1], body: m[2] };
}

/** Reads a top-level scalar like `address: "..."` from front matter text. */
export function field(frontMatter, key) {
  const m = frontMatter.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
  if (!m) return undefined;
  const v = m[1].trim();
  try { return JSON.parse(v); } catch { return v.replace(/^['"]|['"]$/g, ''); }
}
