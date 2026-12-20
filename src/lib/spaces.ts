import { getCollection, type CollectionEntry } from 'astro:content';
import {
  siBluesky, siDiscord, siFacebook, siGithub, siInstagram, siMastodon, siMeetup, siPatreon, siThreads, siTiktok, siTwitch, siVimeo, siX, siYoutube,
} from 'simple-icons';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Space = CollectionEntry<'spaces'>;

/** URL slug for a space: the file name without the province folder. */
export const spaceSlug = (s: Space) => s.id.split('/').pop()!;
export const spaceUrl = (s: Space) => `/#${spaceSlug(s)}`;

const STATUS_ORDER = { active: 0, unverified: 1, paused: 2, closed: 3 } as const;

export async function getSpaces() {
  const all = await getCollection('spaces');
  return all.sort(
    (a, b) =>
      STATUS_ORDER[a.data.status] - STATUS_ORDER[b.data.status] ||
      a.data.name.localeCompare(b.data.name, 'en-CA'),
  );
}

export const SOCIAL_ICONS = {
  instagram: siInstagram,
  facebook: siFacebook,
  x: siX,
  mastodon: siMastodon,
  bluesky: siBluesky,
  discord: siDiscord,
  youtube: siYoutube,
  github: siGithub,
  meetup: siMeetup,
  tiktok: siTiktok,
  threads: siThreads,
  twitch: siTwitch,
  patreon: siPatreon,
  vimeo: siVimeo,
  // simple-icons has no LinkedIn logo (trademark request), so this is a plain "in" mark.
  linkedin: {
    title: 'LinkedIn',
    path: 'M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm2.3 7.6V18h2.8V9.6H6.3Zm1.4-4.3a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Zm3.4 4.3V18h2.8v-4.4c0-1.2.3-2.3 1.7-2.3 1.4 0 1.4 1.3 1.4 2.4V18h2.8v-4.8c0-2.4-.5-4.2-3.3-4.2-1.3 0-2.2.7-2.6 1.4V9.6h-2.8Z',
  },
} as const;

/** Map links: Google Maps search for the street address, or the name and city when there is none. */
export const googleMapsUrl = (s: Space) => {
  const d = s.data;
  const q = d.address ?? [d.name, d.city, d.province].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};

// Favicons are downloaded by `npm run favicons` into public/favicons/, which
// writes index.json (slug -> file name). Spaces without one get a letter.
const FAVICON_INDEX = join(process.cwd(), 'public', 'favicons', 'index.json');
const favicons: Record<string, string> = existsSync(FAVICON_INDEX) ? JSON.parse(readFileSync(FAVICON_INDEX, 'utf8')) : {};
export const faviconUrl = (s: Space) => (favicons[spaceSlug(s)] ? `/favicons/${favicons[spaceSlug(s)]}` : undefined);

/** A stable hue (0-359) per space, used to tint its card. */
export const spaceHue = (s: Space) => {
  let h = 0;
  for (const c of spaceSlug(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 360;
};

export const formatDate = (d?: Date) =>
  d ? d.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) : undefined;

export const REPO = 'https://github.com/funvill/hackspace.ca';
export const editUrl = (s: Space) => `${REPO}/edit/main/src/content/spaces/${s.id}.md`;
export const reportUrl = (s: Space) =>
  `${REPO}/issues/new?template=update-space.yml&title=${encodeURIComponent('Update: ' + s.data.name)}&space=${encodeURIComponent(s.data.name)}`;

/** A short, readable form of a link: "instagram.com/vhs" for https://www.instagram.com/vhs/?hl=en */
export const linkLabel = (url: string) => {
  try {
    const u = new URL(url);
    const text = (u.hostname.replace(/^www\./, '') + decodeURIComponent(u.pathname)).replace(/\/+$/, '');
    return text.length > 48 ? text.slice(0, 47) + '…' : text;
  } catch {
    return url;
  }
};
