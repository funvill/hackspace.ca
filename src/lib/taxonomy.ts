// Fixed lists used by the content schema, the filters and the labels.
// Add a value here first, then use it in a space's front matter.

export const PROVINCES = {
  BC: 'British Columbia',
  AB: 'Alberta',
  SK: 'Saskatchewan',
  MB: 'Manitoba',
  ON: 'Ontario',
  QC: 'Quebec',
  NB: 'New Brunswick',
  NS: 'Nova Scotia',
  PE: 'Prince Edward Island',
  NL: 'Newfoundland and Labrador',
  YT: 'Yukon',
  NT: 'Northwest Territories',
  NU: 'Nunavut',
} as const;

export const KINDS = {
  hackerspace: 'Hackerspace',
  makerspace: 'Makerspace',
  'fab-lab': 'Fab lab',
  'library-makerspace': 'Library makerspace',
  'campus-makerspace': 'Campus makerspace',
  'tool-library': 'Tool library',
  'repair-cafe': 'Repair café',
  'community-shop': 'Community wood or metal shop',
  'artist-studios': 'Artist studios',
  darkroom: 'Darkroom',
  'glass-studio': 'Glass studio',
  'ceramics-studio': 'Ceramics studio',
  'print-shop': 'Print shop',
  'textile-studio': 'Textile studio',
  'bike-coop': 'Bike co-op',
  'media-lab': 'Media and sound lab',
  'bio-lab': 'Community bio lab',
  'art-and-tech': 'Art and technology centre',
  'innovation-hub': 'Innovation hub',
  'arts-centre': 'Community arts centre',
} as const;

export const STATUSES = {
  active: 'Active',
  unverified: 'Not recently verified',
  paused: 'No space right now',
  closed: 'Closed',
} as const;

export const ACCESS = {
  'public-drop-in': 'Public drop-in',
  'open-night': 'Public open night',
  membership: 'Membership',
  classes: 'Classes and workshops',
  'students-only': 'Students only',
  'by-appointment': 'By appointment',
} as const;

export const COST = {
  free: 'Free',
  paid: 'Paid',
  'sliding-scale': 'Sliding scale',
} as const;

export const EQUIPMENT = {
  '3d-printer': '3D printers',
  'laser-cutter': 'Laser cutter',
  'cnc-router': 'CNC router',
  'wood-shop': 'Wood shop',
  'metal-shop': 'Metal shop',
  welding: 'Welding',
  electronics: 'Electronics',
  sewing: 'Sewing and textiles',
  ceramics: 'Ceramics and kilns',
  glass: 'Glass',
  darkroom: 'Darkroom',
  printmaking: 'Printmaking',
  'media-studio': 'Audio and video studio',
  computers: 'Computers',
  'tool-lending': 'Tool lending',
} as const;

export const SOCIALS = [
  'instagram',
  'facebook',
  'x',
  'mastodon',
  'bluesky',
  'discord',
  'youtube',
  'github',
  'meetup',
  'tiktok',
  'threads',
  'linkedin',
  'twitch',
  'patreon',
  'vimeo',
] as const;

export type Province = keyof typeof PROVINCES;
export type Kind = keyof typeof KINDS;
