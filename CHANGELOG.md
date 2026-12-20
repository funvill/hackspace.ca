# Changelog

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
