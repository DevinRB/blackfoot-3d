# Backlog

Ranked by impact for the effort. Each item is done when its test holds.

| # | Task | Impact | Effort | Done when |
| --- | --- | --- | --- | --- |
| 1 | Tune tiers from the owner's speed test (View, Speed test, then send the Report) | high | low | A Report from the owner's phone shows p95 under 33 ms in both zones on the automatic tier |
| 2 | Photo check of the places marked `PHOTO:` in `src/landmarks/` (Nuart front, depot track side, Jensen Grove, murals). Workflow: `docs/PHOTOS.md` | high | low | No `PHOTO:` mark is left for a finished landmark in `npm run house -- todo` |
| 3 | Harmony and Lynn from the owner's photos or picked colours, in `data/photo-details.json`. Workflow: `docs/PHOTOS.md` | high | medium | `npm run house -- todo` shows a sourced wall colour for every house on both streets, or PROGRESS.md says which stay a guess |
| 4 | Skate park bowls, boat ramp, dock and beach at Jensen Grove | medium | medium | Each has a sourced position and shape, or is listed as not verifiable |
| 5 | Corner ramp pads at crossings (added in `streetscape.ts`; full sloped gutter-pan mesh still optional in pipeline) | medium | low | Ramps appear at mapped intersection corners in street shots |
| 6 | M4: fairgrounds, Historical Museum, courthouse (built from public exterior photos in `courthouse.ts`, `museum.ts`, `fairgrounds.ts`; refine side/rear details if owner adds photos) | medium | low | All 6 landmark IDs pass `landmarks.test.ts` and render cleanly |
| 7 | Street lights and porch lights at dusk (done in Harmony style pass; verify on phone) | medium | low | Dusk shot of zone B shows lit streets within the draw-call budget |
| 8 | Tree species shapes: cottonwood, poplar, spruce, juniper, ornamental (done in Harmony style pass) | medium | medium | At least 5 crown shapes chosen from the lidar height-to-width ratio |
| 9 | Check fences traced from lidar | medium | medium | Zone fences compared with the photo; false runs removed in `overrides.json` |
| 10 | Power lines and poles along streets | medium | medium | Poles found in lidar in zones A and B, joined with wires |
| 11 | Parked cars, mailboxes, bins (done as sparse seeded decoration in `streetscape.ts`) | low | low | Sparse, seeded, tagged as decoration, none in the inspect data |
| 12 | Offline cache | low | low | A second visit in flight mode opens the last area |
