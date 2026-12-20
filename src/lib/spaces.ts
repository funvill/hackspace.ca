import { getCollection, type CollectionEntry } from 'astro:content';
import { siBluesky, siDiscord, siFacebook, siGithub, siInstagram, siMastodon, siMeetup, siX, siYoutube } from 'simple-icons';

export type Space = CollectionEntry<'spaces'>;

/** URL slug for a space: the file name without the province folder. */
export const spaceSlug = (s: Space) => s.id.split('/').pop()!;
export const spaceUrl = (s: Space) => `/spaces/${spaceSlug(s)}/`;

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
} as const;

export const formatDate = (d?: Date) =>
  d ? d.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) : undefined;

export const REPO = 'https://github.com/funvill/hackspace.ca';
export const editUrl = (s: Space) => `${REPO}/edit/main/src/content/spaces/${s.id}.md`;
export const reportUrl = (s: Space) =>
  `${REPO}/issues/new?template=update-space.yml&title=${encodeURIComponent('Update: ' + s.data.name)}&space=${encodeURIComponent(s.data.name)}`;
