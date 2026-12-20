# hackspace.ca

A directory of hackerspaces, makerspaces, fab labs, tool libraries, repair cafés, community shops and other creative spaces across Canada, with a map, search and resources for organizers.

Built with [Astro](https://astro.build/). Each space is one markdown file with front matter, and everything shows on a single page: a map, a search box, kind-of-space tags to filter by, and cards that expand for details. The map is [MapLibre](https://maplibre.org/) with [OpenFreeMap](https://openfreemap.org/) tiles, and social icons are [Simple Icons](https://simpleicons.org/). Hosted on GitHub Pages.

All listings are [CC0](LICENSE).

## Add or update a space

- **No GitHub skills needed:** use the [issue forms](https://github.com/funvill/hackspace.ca/issues/new/choose). A moderator turns them into listings.
- **Pull request:** copy a file in `src/content/spaces/<province>/`, edit it, and open a PR. The PR check builds the site and fails if any field is wrong.

Every change is reviewed by a person before it goes live.

### Listing format

`src/content/spaces/bc/makerlabs.md`:

```yaml
---
name: "MakerLabs"
kinds: ["makerspace", "community-shop"]   # see src/lib/taxonomy.ts
status: "active"                           # active | unverified | paused | closed
status_note: "Optional note shown when not active"
province: "BC"
city: "Vancouver"
region: "Metro Vancouver"                  # optional
address: "780 E Cordova St, Vancouver, BC V6A 1M3"
geo: { lat: 49.28, lng: -123.08 }          # optional, `npm run geocode` fills it in
geo_precision: "address"                   # address | city
website: "https://www.makerlabs.com/"
socials:                                   # instagram, facebook, x, mastodon, bluesky, threads, tiktok, youtube, twitch, discord, github, meetup, linkedin, patreon, vimeo
  instagram: "https://instagram.com/makerlabs"
access: ["public-drop-in", "membership"]   # see src/lib/taxonomy.ts
cost: "paid"                               # free | paid | sliding-scale
open_night: "Tuesdays 7pm"                 # optional
equipment: ["laser-cutter", "wood-shop"]   # see src/lib/taxonomy.ts
languages: ["en"]                          # en | fr
founded: 2013
last_verified: 2026-12-20
verified_by: "moderator"                   # moderator | organizer
claimed: false
added: 2022-10-22
sources: ["https://example.com/article"]
tags: ["woodworking", "youth"]             # optional free tags, shown as tag:Woodworking
---
Two or three sentences, in our own words, about what people can make there and who can use it.
```

The allowed values for `kinds`, `access`, `equipment` and `province` live in `src/lib/taxonomy.ts`; the schema is in `src/content.config.ts`.

### Tags

Tags come from the front matter, so they never need typing twice: `location:` (province, region and city), `kind:`, `equipment:`, `access:`, `cost:`, `language:`, `status:`, plus `tag:` for the free `tags` list. In the filter box, tags of the same namespace widen the list (`location:Alberta location:BritishColumbia`), different namespaces narrow it, and a leading minus leaves a tag out (`-kind:ToolLibrary`). Plain words search the name and description. The filter is kept in the URL (`/?q=location:BritishColumbia`), so a filtered list can be shared.

Closed spaces keep their file with `status: "closed"`, so the history stays.

## Develop

Needs Node.js 22.23.4 or newer.

```sh
npm install
npm run dev          # http://localhost:4321
npm run build        # builds to dist/
npm run preview      # serves dist/
npm run geocode      # adds coordinates to listings that have an address
npm run check-links  # checks every link in the listings (--report=report.md for a table)
npm run favicons     # downloads each space's favicon into public/favicons/ (--all to refresh)
npm run discover     # finds spaces in OpenStreetMap, Wikidata, fablabs.io and the RCAAQ open data that we do not list yet, writes leads/discover.csv for review (add checked-and-rejected leads to scripts/discover-ignore.txt)
```

## Automation

- `deploy.yml`: fetches any missing favicons, then builds and deploys to GitHub Pages on every push to `main`.
- `check.yml`: builds every pull request, which validates every listing.
- `link-check.yml`: on the 1st of each month, opens an issue listing broken links. Nothing is removed automatically.

## Releasing

The footer shows the version from `package.json`, the commit and the build date.

1. Bump `version` in `package.json` and add a section to `CHANGELOG.md`.
2. Merge to `main`. `deploy.yml` builds and publishes the site.
3. Tag the merge commit `vX.Y.Z` and create a GitHub release from the changelog section, so the footer's version link works.

GitHub Pages must be set to deploy from **GitHub Actions** (Settings → Pages → Source). The custom domain comes from `public/CNAME`.
