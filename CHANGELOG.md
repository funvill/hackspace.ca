# Changelog

## Unreleased

Search engine and AI search visibility.

- **Province and city pages.** `/bc/`, `/bc/vancouver/` and so on: one page per province or territory with spaces, and one per city with 3 or more, each linking to the map filtered to that place.
- **A page per space** at `/spaces/<slug>/`, for search engines. They link back to the space's card on the map, and are reached from the province and city pages and the sitemap; the map page itself is unchanged.
- **schema.org data on every page:** WebSite everywhere, a Dataset for the CC0 listings on the home page, an ItemList and breadcrumbs on area pages, and a Place (address, coordinates, website and socials) on each space page.
- Sitemap lists every page, with the last-verified date for spaces. New `/llms.txt` guide for AI tools.
- Better titles and descriptions, a 1200×630 share image, and the 404 page is marked noindex.
- Space names on the map page are now headings (h3), for screen readers and search engines.
- Social icons are defined once and reused, which takes about 440 KB off the home page.

## 2.0.0 (2026-12-20)

A full rebuild of hackspace.ca as an Astro site.

- **All of Canada, all creative spaces.** 217 listings: hackerspaces, makerspaces, fab labs, library and campus makerspaces, tool libraries, DIY bike co-ops, print, media, ceramics and glass studios, darkrooms and community arts centres. The old page listed about 85.
- **One file per space.** Each listing is a markdown file in `src/content/spaces/<province>/` with front matter checked against a schema, so a pull request with a bad field fails its build.
- **Single page directory.** Map, search box and cards on one page. Cards expand for details, with a mini map, address, hours, equipment, costs and social links. Cards are shuffled on load so no space looks favoured.
- **Tags for filtering and sorting.** Every listing gets tags like `location:BritishColumbia` or `kind:FabLab`. Search accepts tags and words together, and the query is kept in the URL so searches can be shared.
- **Map.** MapLibre with OpenFreeMap tiles, full-screen mode and the selected space highlighted. Only spaces with a street address are pinned (116 today).
- **Resources page** for organizers and visitors (7 links), including the artist-run centre and media arts networks.
- **Contribution flow.** Issue forms to add, update or claim a space, or add a resource. Every change is reviewed by a person.
- **Open data.** All listings are CC0 and published at `/spaces.json`.
- **Maintenance scripts.** `npm run geocode`, `npm run favicons`, `npm run check-links` (also monthly in GitHub Actions) and `npm run discover`, which finds candidate spaces in OpenStreetMap, Wikidata, fablabs.io and the RCAAQ open data for a person to review.
- Version number, commit and build date in the footer.

## 1.x

The original single `index.html` list (2012 to 2025).
