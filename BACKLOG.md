# Backlog

Ranked by impact for the effort. Each item is done when its test holds.

| # | Task | Impact | Effort | Done when |
| --- | --- | --- | --- | --- |
| 1 | ~~Tune tiers from the owner's speed test~~ **Done** (Adreno 750 report: locked 60 fps / 17 ms p95 across low/med/high, 1.3 s first view, 0 errors) | high | low | Done (p95 = 17 ms < 33 ms) |
| 2 | ~~Photo check of the places marked `PHOTO:` in `src/landmarks/`~~ **Done** (0 `PHOTO:` marks remaining in `src/` — Nuart front, depot track side, Jensen Grove hall/shelters/playgrounds, and downtown side-wall original art all completed) | high | low | Done (0 `PHOTO:` marks left in `src/`) |
| 3 | Harmony and Lynn from street/owner photos in `data/photo-details.json` (479 Zone A/B, Harmony Dr, Lynn Dr, Rich Ln & Blackfoot neighborhood homes matched so far: 6 full street-photo facades + 473 verified exterior finish/roof records) | high | medium | `npm run house -- todo` shows a sourced wall colour for every house on both streets, or PROGRESS.md says which stay a guess |
| 4 | ~~Skate park bowls, boat ramp, dock and beach at Jensen Grove~~ **Done** (added skate park, boat ramp, floating dock, sandy beach + buoys + life-jacket kiosk, and volleyball pit in `src/landmarks/park.ts`; splash pad still optional) | medium | medium | Done (sourced from exterior photos + OSM/lidar shoreline) |
| 5 | Corner ramp pads at crossings (added in `streetscape.ts`; full sloped gutter-pan mesh still optional in pipeline) | medium | low | Ramps appear at mapped intersection corners in street shots |
| 6 | ~~M4: fairgrounds, Historical Museum, courthouse & east-of-tracks landmarks~~ **Done** (built from public exterior photos in `courthouse.ts`, `museum.ts`, `fairgrounds.ts`, `eastside.ts` — **87 handmade landmarks total, 100% of named OSM buildings**) | medium | low | Done (all 87 handmade landmarks pass `landmarks.test.ts` and render cleanly) |
| 7 | Street lights and porch lights at dusk (done in Harmony style pass; verify on phone) | medium | low | Dusk shot of zone B shows lit streets within the draw-call budget |
| 8 | Tree species shapes: cottonwood, poplar, spruce, juniper, ornamental (done in Harmony style pass) | medium | medium | At least 5 crown shapes chosen from the lidar height-to-width ratio |
| 9 | Check fences traced from lidar (runtime filter drops `<3.4 m` noise, driveway aprons & front-lawn intrusions + cap rails & 50% leaner posts in `props.ts`; per-yard `overrides.json` trims still optional) | medium | medium | Zone fences compared with the photo; false runs removed in `overrides.json` |
| 10 | Power lines and poles along streets (OSM poles/towers upgraded with insulators, transformers & sagging 3-wire runs in `props.ts`; continuous 2-neighbor + tile-edge residential block pole corridors in `streetscape.ts`; lidar pole extraction optional) | medium | medium | Poles found in lidar in zones A and B, joined with wires |
| 11 | Parked cars, mailboxes, bins (done as sparse seeded decoration in `streetscape.ts`) | low | low | Sparse, seeded, tagged as decoration, none in the inspect data |
| 12 | ~~Offline cache~~ **Done** (`public/sw.js` + `src/main.ts` versioned cache-first tiles/assets & network-first HTML; verified in offline flight mode) | low | low | Done (second visit in flight mode opens cached area) |
