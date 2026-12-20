// Tags are worked out from each space's front matter, so nobody has to type
// them twice. A tag looks like `namespace:Value`, for example
// `location:BritishColumbia` or `kind:ToolLibrary`. Matching ignores case,
// spaces, accents and punctuation, so `location:british-columbia` works too.
import { ACCESS, COST, EQUIPMENT, KINDS, PROVINCES, STATUSES } from './taxonomy';
import type { Space } from './spaces';

export const NAMESPACES = {
  location: 'Location',
  kind: 'Kind of space',
  equipment: 'Equipment',
  access: 'Access',
  cost: 'Cost',
  language: 'Language',
  status: 'Status',
  tag: 'Other tags',
} as const;
export type Namespace = keyof typeof NAMESPACES;

export interface Tag {
  ns: Namespace;
  /** What people see and type, e.g. BritishColumbia */
  value: string;
  /** Lower-case form used for matching, e.g. location:britishcolumbia */
  key: string;
  /** Plain-language label, e.g. British Columbia */
  label: string;
  /** A small picture shown in the pill, e.g. 🚲 for a bike co-op */
  icon?: string;
}

// One emoji per tag value, keyed by the value as written in front matter.
// Places get none: their colour already sets them apart. Edit freely.
export const TAG_ICONS: Partial<Record<Namespace, Record<string, string>>> = {
  kind: {
    hackerspace: '💻', makerspace: '🛠️', 'fab-lab': '🏭', 'library-makerspace': '📚', 'campus-makerspace': '🎓',
    'tool-library': '🧰', 'repair-cafe': '🔧', 'community-shop': '🪚', 'artist-studios': '🎨', darkroom: '📷',
    'glass-studio': '🔮', 'ceramics-studio': '🏺', 'print-shop': '🖨️', 'textile-studio': '🧵', 'bike-coop': '🚲',
    'media-lab': '🎙️', 'bio-lab': '🧬', 'art-and-tech': '🎛️', 'innovation-hub': '💡', 'arts-centre': '🎭',
  },
  equipment: {
    '3d-printer': '🧱', 'laser-cutter': '⚡', 'cnc-router': '⚙️', 'wood-shop': '🪵', 'metal-shop': '🔩', welding: '🔥',
    electronics: '🔌', sewing: '🪡', ceramics: '🏺', glass: '🔮', darkroom: '📷', printmaking: '🖨️',
    'media-studio': '🎬', computers: '🖥️', 'tool-lending': '🧰',
  },
  access: {
    'public-drop-in': '🚪', 'open-night': '🌙', membership: '🪪', classes: '📝', 'students-only': '🎓', 'by-appointment': '📅',
  },
  cost: { free: '🆓', paid: '💲', 'sliding-scale': '⚖️' },
  language: { French: '💬', English: '💬' },
  status: { active: '✅', unverified: '❔', paused: '⏸️', closed: '🚫' },
};

/** "British Columbia" -> "BritishColumbia", "repair-cafe" -> "RepairCafe" */
export const camel = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join('');

export const tagKey = (ns: string, value: string) => `${ns.toLowerCase()}:${camel(value).toLowerCase()}`;

const make = (ns: Namespace, value: string, label: string): Tag => ({
  ns, value: camel(value), key: tagKey(ns, value), label, icon: ns === 'tag' ? '🏷️' : TAG_ICONS[ns]?.[value],
});

export function spaceTags(space: Space): Tag[] {
  const d = space.data;
  const tags: Tag[] = [make('location', PROVINCES[d.province], PROVINCES[d.province])];
  if (d.region) tags.push(make('location', d.region, d.region));
  if (d.city) tags.push(make('location', d.city, d.city));
  for (const k of d.kinds) tags.push(make('kind', k, KINDS[k]));
  for (const e of d.equipment) tags.push(make('equipment', e, EQUIPMENT[e]));
  for (const a of d.access) tags.push(make('access', a, ACCESS[a]));
  if (d.cost) tags.push(make('cost', d.cost, COST[d.cost]));
  for (const l of d.languages) tags.push(make('language', l === 'fr' ? 'French' : 'English', l === 'fr' ? 'French' : 'English'));
  if (!d.warning) tags.push(make('status', d.status, STATUSES[d.status]));
  for (const t of d.tags) tags.push(make('tag', t, t));
  // Drop duplicates (a city and region with the same name, say).
  return tags.filter((t, i) => tags.findIndex((u) => u.key === t.key) === i);
}

/** Extra keys that match a space without being shown, e.g. location:bc. */
export const aliasKeys = (space: Space) => [tagKey('location', space.data.province)];
