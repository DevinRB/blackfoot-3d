# Progress

## 27 December 2026: Triangle headroom optimization, residential front walkways, downtown rear-alley props & 23 more verified homes (272 total)

- **Triangle headroom optimization (`src/layers/streetscape.ts`, `src/config.ts`)**: Replaced vehicle roof boxes with 2-tri `flatQuad` caps, merged 3-insulator utility pole crossarms into 1 clean bar, trimmed wire sag from 4 to 3 segments, tightened residential foundation shrubs to 1–2 tidy shrubs, and tuned `medium` tier (`maxMid: 600`, `farSheds: 220`), dropping `medium` triangles from `497.3k → 493.5k` and `high` from `485.3k → 483.8k` even after adding walkways and alley props (**0 extra draw calls**).
- **Residential front concrete walkways (`src/layers/streetscape.ts`)**: Added a 2-tri `flatQuad` pale-concrete walkway extending from each measured house `door` out toward the sidewalk/driveway, visually verified aligned to front doors and yards with zero floating or street clipping.
- **Downtown rear-alley details (`src/landmarks/downtown.ts`)**: Added `addAlleyProps` placing dark-green steel commercial dumpsters with sloped black lids and galvanized electric meter boxes + vertical conduit flush against plain rear alley walls of downtown blocks (automatically skipping any side/back wall that already carries a storefront or stylized mural).
- **23 more verified homes (`data/photo-details.json`) — 272 total**: Added 23 verified brick, stucco, vinyl/wood siding, and metal-siding exterior records across Blackfoot residential streets including Bingham St, NW Main St, Hall St, Lansing St, Cromwell Ln, Lena Ln, E Walker St, N University Ave, Minor St, Collins St, and Blueberry Trl, reaching **272 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 320.8k tris / 93 MB; `medium` 113 draws / 493.5k tris / 109 MB; `high` 116 draws / 483.8k tris / 134 MB; `4.32 MB` first download; `1.13 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 27 December 2026: Downtown rooftop HVAC & mechanicals, offline flight-mode cache (Backlog #12) & 24 more verified homes (250 milestone!)

- **Downtown rooftop HVAC units & exhaust vents (`src/landmarks/downtown.ts`)**: Added `addRooftopEquipment` across all 18 flat-roofed downtown commercial blocks (**0 extra draw calls**): inset steel roof curbs, galvanized ribbed HVAC cabinets, dark top fan grilles, and exhaust hoods sized to each building's footprint and aligned to its principal roof axis.
- **Offline cache for airplane mode (`public/sw.js`, `src/main.ts` — Backlog #12 done)**: Added a lightweight versioned service worker (`blackfoot-3d-v1`) using network-first for HTML navigation and cache-first for visited tiles and static assets, verified in Playwright offline flight mode (`setOffline(true)` reloads the cached area cleanly with 241.8k triangles and 0 console errors).
- **24 more verified homes (`data/photo-details.json`) — 250 milestone reached**: Added 24 verified brick, stucco, vinyl/wood siding, metal-siding, and metal-roof exterior records across Opal St, Grant St, Curtis St, N University Ave, S Fisher Ave, Benton Dr, Sage Cir, Henderson Dr, Robertson St, Rice St, Robert St, Rodgers Ave, Roy Ave, Sonny St, Shirley St, Sparling St, Teeples Dr, S Adams Ave, Tana Dr, Sumac St, and Coopers Way, reaching **250 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 322.7k tris / 93 MB; `medium` 112 draws / 497.3k tris / 109 MB; `high` 116 draws / 485.3k tris / 134 MB; `4.58 MB` first download; `1.12 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 27 December 2026: Zero PHOTO: marks left — Jensen Grove & Downtown side walls, streetscape triangle optimization & 23 more verified homes (226 total)

- **Streetscape triangle optimization (`src/layers/streetscape.ts`)**: Added a 2-triangle `flatQuad` helper (replacing 10-triangle boxes on flat painted commercial parking stripes, ADA blue markings/icons, intersection corner ramp pads/tactile strips, grade-crossing decks, and steel railhead caps) and relaxed outer-block crosstie spacing from `2.1 m` to `2.4 m` (keeping dense `1.15 m` behind the Depot), cutting `medium` triangles from `495.6k → 494.0k` and `high` from `484.1k → 481.7k` even after adding all new Jensen Grove & Downtown geometry (**0 extra draw calls**).
- **Jensen Grove Park picnic hall, shelters & playgrounds (`src/landmarks/park.ts`)**: Added diagonal timber knee braces, steel column bases, perimeter concrete slab curb, charcoal picnic grill, and park trash bin to the picnic hall (`buildHall`); galvanized steel post bases and dark eave fascia trim to all 8 park shelters (`buildShelter`); and raised timber safety border curbs, warm wood-fiber mulch beds, climbing ladder rungs (`playEast`), and a red tower roof finial (`playWest`) to both playgrounds, clearing both `PHOTO:` marks in `park.ts`.
- **Downtown side-wall original stylized art & architectural bays (`src/landmarks/downtown.ts`)**: Added full side-wall elevations to `osm-w1291806587` (Bridge St corner: 37 m stucco elevation with 4 pilasters, cornice band, 6 upper windows, service door, and two framed original stylized Idaho geometric wall-art panels) and `osm-w1158085922` (Main St side: 33 m brick elevation with brick pilasters, blue-framed upper windows, framed blue service door, and an original stylized geometric wall-art panel), clearing all 3 `PHOTO:` marks in `downtown.ts` (**0 `PHOTO:` marks remaining in `src/`**, completing Backlog #2).
- **23 more verified homes (`data/photo-details.json`)**: Added 23 verified brick, stucco, vinyl/wood siding, metal-siding, and metal-roof exterior records across Arbon Dr, Centennial St, W Center St, Clark Dr, Dortha St, Country Ave, E Court St, Hillridge Ave, Jefferson St, Parker Ave, N Adams Ave, Monroe St, Pearl Dr, E Bridge St, Johnson St, James St, Kirby St, and McAdoo St, bringing `data/photo-details.json` to **226 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 322.1k tris / 93 MB; `medium` 112 draws / 494.0k tris / 109 MB; `high` 116 draws / 481.7k tris / 134 MB; `4.84 MB` first download; `1.12 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 26 December 2026: Union Pacific downtown railroad corridor & grade crossings + 18 more verified homes (203 total)

- **Union Pacific downtown railroad corridor & 4 grade crossings (`src/layers/streetscape.ts`)**: Added **530 m** of continuous 3D railroad track along the real OSM Union Pacific alignment running behind the Blackfoot Depot / Idaho Potato Museum from Judicial St through Bridge St and Alice St to Francis St (**0 extra draw calls**, merged per-tile into `StreetscapeLayer`): crushed-granite ballast bed with darker crown, creosote timber crossties (dense behind the Depot), standard-gauge twin steel rails with bright railheads, flush grade-crossing decks at all 4 downtown crossings, and 8 galvanized crossing assemblies (concrete pedestals, twin red flashers, white `X` crossbuck blades, gate mechanisms, and continuous upright red-and-white striped gate arms).
- **18 more verified homes (`data/photo-details.json`) — 200+ milestone reached**: Added 18 verified brick, stucco, vinyl/wood siding, and metal-siding exterior records across Last St, Clover Ln, S University Ave, Clifford St, Horrocks Dr, S Broadway St, S Stout Ave, Elaine St, York Dr, Benton Dr, Bergeson Dr, Christensen Dr, Apple St, Archer St, and Cone St (`ms-f1ae870e-d9eb`, `ms-6a8db600-9308`, `ms-be3c73fe-b94d`, `ms-e454916e-7fe1`, `ms-4e3a56f1-a8bd`, `ms-737c0f8c-8237`, `ms-44e79445-f12b`, `ms-4e9d567e-8290`, `ms-aa01f8d6-f8d9`, `osm-w1459605957`, `ms-e8717fbc-aaee`, `ms-5f565259-ade7`, `osm-w1459606111`, `osm-w1459606012`, `osm-w1459606079`, `ms-454ec1d8-7646`, `osm-w1459595841`, `ms-6801bc39-adb6`), bringing `data/photo-details.json` to **203 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 323.7k tris / 93 MB; `medium` 112 draws / 495.6k tris / 109 MB; `high` 116 draws / 484.1k tris / 134 MB (0 extra draw calls); `4.84 MB` first download; `1.11 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 26 December 2026: Blackfoot Depot track side & south end + 18 more verified homes (185 total)

- **Blackfoot Depot / Idaho Potato Museum track side & south end (`osm-w369590781`, `src/landmarks/depot.ts`)**: Replaced the plain SE track-side wall (44.8 m) and sparse SW south end (15.5 m) using archival Union Pacific depot track-side photography, clearing the `PHOTO:` mark in `depot.ts`. Added the projecting stone operator's bay window with stepped parapet gable and 3 tall double-hung windows, two dark timber freight/baggage double doors, a passenger platform door, paired white-trimmed windows with limestone lintels, rhythmic white eave brackets, corner quoins, continuous stone plinth, and concrete trackside platform apron with curb edge, plus paired windows, corner quoins, and a raised unclipped `BLACKFOOT` station name board on the SW end.
- **18 more verified homes (`data/photo-details.json`)**: Added 18 verified brick, stucco, vinyl/lap siding, metal-siding, and metal-roof exterior records across N Shilling Ave, Jones St, S University Ave, W Dove Cir, S Stout Ave, N Spruce St, Pendlebury Ln, Gary Dr, W Sexton St, E Alice St, N/S Fisher St, York Dr, S Meridian St, and Sunset Ave (`ms-d10d5de0-0544`, `ms-7cec14d7-881e`, `ms-0e96faeb-6e69`, `osm-w1005477181`, `ms-f927bec1-2161`, `ms-cb9cf21a-7246`, `ms-3df77744-a27a`, `lidar--15850_-225`, `ms-a155f9a9-d9cf`, `ms-f16fabfd-f5a3`, `ms-9b268964-78c5`, `ms-27a154c1-716e`, `ms-49b67278-b550`, `ms-f5e4ff0b-5155`, `ms-d80e5c60-6232`, `osm-w1459605956`, `ms-bf889daf-7351`, `ms-b02f8b56-09ea`), bringing `data/photo-details.json` to **185 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 316.8k tris / 93 MB; `medium` 112 draws / 485.0k tris / 109 MB; `high` 116 draws / 484.6k tris / 134 MB (~15.4k headroom below 500k, 0 extra draw calls); `4.84 MB` first download; `1.11 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 26 December 2026: Commercial parking-lot striping & curb islands (12 anchors) & 13 more verified homes (167 total)

- **Commercial parking-lot striping, ADA stalls, wheel stops & landscaped curb islands (`src/layers/streetscape.ts`)**: Added curated zero-extra-draw-call commercial parking aprons across **12 major Blackfoot retail & civic anchors** (Walmart Supercenter, Burto's, Kesler's Market, Corner Pharmacy, Parkway Dr Commercial Plaza, Parkway Dr Modern Drive-Thru, Parkway Dr Cantina Drive-Thru, Parkway Dr Coastal Grill, S Spruce Hardware, Pony Express Commercial Center, Blackfoot Christian Fellowship, and Super 8) with charcoal asphalt pads, painted white stall stripes, ADA blue accessible stall markings, concrete wheel stops, raised concrete landscaped curb islands with shrubs, and sparse deterministic parked vehicles.
- **13 more verified homes (`data/photo-details.json`)**: Added 13 verified brick, stucco, metal, and vinyl/siding exterior & metal-roof records across W Harmony Dr, Lynn Dr, Highland Dr, N Fisher St, S University Ave, E Francis St, Teton Rd, N Broadway St, S Meridian St, Dewey St, Dennis Ave, and S Fisher Ave (`osm-w1459598204`, `osm-w1459605924`, `ms-83930d9f-92f2`, `ms-294bcc65-4360`, `ms-fb074ad7-cad7`, `ms-d06b7f0a-5b89`, `ms-3a9a262e-dd88`, `ms-7ee314d0-09fb`, `ms-5b16389c-3057`, `ms-2f39c8c6-93fc`, `osm-w1594655539`, `osm-w1594654888`, `ms-4a8bda49-8c16`), bringing `data/photo-details.json` to **167 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 315.8k tris / 93 MB; `medium` 112 draws / 483.0k tris / 109 MB; `high` 116 draws / 483.6k tris / 134 MB (~16.4k headroom below 500k, 0 extra draw calls); `4.84 MB` first download; `1.11 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 26 December 2026: 100% of named OSM landmarks (87 handmade total) & 15 more verified homes (154 total)

- **All 7 remaining named OSM landmarks (`src/landmarks/eastside.ts`, `src/landmarks/index.ts`)**: Completed every remaining named OSM building across Blackfoot, reaching **87 handmade landmarks** total (**100% of all named OSM buildings**, original stylized architecture, zero copied logos):
  - **Highland Dr Kingdom Hall (`osm-w369719262`)**: Cream-beige stucco & river-stone wainscot hall with flush charcoal eave fascia hugging the pitched roof, dark-framed windows, and recessed side wing.
  - **Highland Dr Timber Hall (`osm-w1093146451`)**: Warm cedar-tan horizontal siding, dark river-stone wainscot, crisp charcoal eave fascia, covered timber-post entry canopy over a wide glazed multi-bay storefront, and flanking windows.
  - **Burto's Neighborhood Shop (`osm-w1169238991`)**: Cool-gray stucco, dark-brick corner plinths, crimson fascia band under flush black parapet coping, and full-width mullioned storefront glazing.
  - **4 remaining Eastern Idaho State Fairgrounds outbuildings (`osm-w369580078` Race Horse Barns, `osm-w369580084` Security, `osm-w369580093` Beer Garden, `osm-w369580083` Main Office)**: Upgraded with `buildFairBarn` (ribbed galvanized steel walls, barn-red base wainscot & flush eave trim, and centered barn doors).
- **15 more verified homes (`data/photo-details.json`)**: Added 15 verified brick, stucco, siding, and metal-roof exterior records across Blackfoot residential streets including Harmony Dr (`ms-56eb1a6c-43e3`, `ms-347131fb-e958`, `osm-w1459598171`, `lidar-8042_-28705`, `ms-0d2fcf55-2eff`, `lidar-8191_-31316`, `lidar-902_-1678`, `lidar-12958_-6391`, `ms-dd96653a-7f32`, `ms-aaa9fec6-9970`, `ms-a906d14b-4994`, `ms-63665933-b520`, `ms-333c3166-44ac`, `osm-w1459598178`, `ms-667d5050-2a3b`), bringing `data/photo-details.json` to **154 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 315.8k tris / 93 MB; `medium` 112 draws / 482.6k tris / 109 MB; `high` 116 draws / 483.2k tris / 134 MB (~16.8k headroom below 500k); `4.83 MB` first download; `1.10 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 26 December 2026: 5 Parkway, Meridian & Civic landmarks (80 handmade total) & 18 more verified homes (139 total)

- **5 Parkway Dr, N Meridian & Civic landmarks (`src/landmarks/eastside.ts`, `src/landmarks/index.ts`)**: Upgraded five more named Blackfoot landmarks, reaching **80 handmade landmarks** total (original stylized architecture, zero copied logos):
  - **Blackfoot Christian Fellowship (`800 James St`, `osm-w369719258`)**: Cream-sand stucco & river-stone wainscot fellowship hall with cedar-soffit steel portico on stone-base columns, glazed narthex entry, and rhythmic sanctuary windows hugging the multi-part pitched rooflines.
  - **Pony Express Commercial Center (`osm-w1417651302`)**: Warm tan-adobe stucco & galvanized ribbed wainscot western commercial center with terracotta roof fascia, full-length timber-post boardwalk canopy, and four storefront glass bays.
  - **Parkway Dr Commercial Plaza (`XII Stones`, `1247 Parkway Dr`, `osm-w1154900083`)**: Limestone-tan stucco & stacked-stone wainscot, flush slate eave fascia, timber-beam entry portico on stone-base piers, and Parkway-facing windows.
  - **Parkway Dr Coastal Grill (`1368 Parkway Dr`, `osm-w1391516473`)**: Sand-terracotta stucco, coastal teal fascia reveal & cantilevered blade, warm cedar entry portal, wide corner dining windows, and NE drive-thru awning.
  - **N Meridian Auto Service Center (`213 N Meridian St`, `osm-w1169238992`)**: Off-white masonry, slate base plinth, burgundy-crimson fascia band, three tall drive-through service bays on both S & N facades, and glazed customer waiting room on N Meridian.
- **18 more verified homes (`data/photo-details.json`)**: Added 18 verified brick, stucco, siding, and metal-roof exterior records across Blackfoot residential streets (`osm-w1459595735`, `ms-441a8f9e-8990`, `ms-b5249631-b3c4`, `ms-ccf67567-77d8`, `ms-96c27bce-ce98`, `ms-a97c942e-1a49`, `ms-e124b88d-1759`, `ms-15df7704-c80c`, `ms-0f2e284f-08e4`, `osm-w1459595802`, `ms-1e96818e-0a26`, `ms-f95c19bb-93c2`, `ms-0467bab8-6a8d`, `ms-949f735b-512b`, `ms-fa26daa7-763f`, `ms-4dad30b6-de9a`, `ms-7cd29849-f981`, `ms-28b5545c-d621`), bringing `data/photo-details.json` to **139 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 315.8k tris / 93 MB; `medium` 112 draws / 483.1k tris / 109 MB; `high` 116 draws / 483.7k tris / 134 MB (~16.3k headroom below 500k); `4.83 MB` first download; `1.10 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 26 December 2026: 4 Parkway Dr & S Meridian commercial anchors (75 handmade total) & 19 more verified homes (121 total)

- **4 Parkway Dr & S Meridian commercial anchors (`src/landmarks/eastside.ts`, `src/landmarks/index.ts`)**: Upgraded four major Blackfoot corridor retail/dining anchors (**75 handmade landmarks** total, original stylized architecture with zero copied corporate logos):
  - **Corner Pharmacy (`60 S Meridian St`, `osm-w1377916198`)**: Warm tan-buff stucco & brick-wainscot corner drugstore with stepped NW corner entry tower, dark-green window awnings, wide storefront glazing, and east-side drive-thru pharmacy canopy on brick piers.
  - **Parkway Dr Travel Center & Fuel Canopy (`1243 Parkway Dr`, `osm-w1154900082`)**: Off-white stucco convenience store with cobalt-blue & crimson fascia, wide glazed storefront, cantilevered forecourt fuel canopy with glowing dusk soffit on silver steel columns, and two fuel pump islands with safety bollards.
  - **Parkway Dr Modern Drive-Thru (`1285 Parkway Dr`, `osm-w442986594`)**: Charcoal-gray stucco & warm cedar-wood feature frame, flush dark-steel parapet coping with golden-amber architectural reveal, panoramic dining glass, cantilevered dark entry blade, and NW drive-thru pickup canopy.
  - **Parkway Dr Cantina Drive-Thru (`1411 Parkway Dr`, `osm-w442986585`)**: Cool-gray stucco, dark-charcoal plinth, stepped slate-purple central entry tower with light-silver cap, flanking dining glass with shade canopies, and NW drive-thru window canopy.
- **19 more verified homes (`data/photo-details.json`)**: Added 19 verified brick, stucco, siding, and metal-roof exterior records across Blackfoot residential neighborhoods (`ms-8a2ade6c-5303`, `ms-e6732247-8770`, `ms-dc50db4b-a707`, `osm-w1093146480`, `ms-6ffe20d7-b02e`, `ms-b1c67a23-0425`, `ms-b50def69-56eb`, `ms-e0cba6eb-50cc`, `ms-b0069e22-90d3`, `osm-w1459595870`, `ms-af42d596-16c8`, `ms-84e8e3a6-0c72`, `ms-0e11e3f5-bb59`, `ms-0852644b-5014`, `ms-13ccc482-05e9`, `osm-w448205179`, `ms-d869e173-bc4a`, `ms-830c31d4-ae79`, `ms-fd7c72b3-ecb5`), bringing `data/photo-details.json` to **121 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 315.8k tris / 93 MB; `medium` 112 draws / 483.1k tris / 109 MB; `high` 116 draws / 483.7k tris / 134 MB (~16.3k headroom below 500k); `4.83 MB` first download; `1.09 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 26 December 2026: Walmart Supercenter, 5 Fairgrounds barns + eave fix (71 handmade total) & 16 more verified homes (102 total)

- **Walmart Supercenter Blackfoot (`565 Jensen Grove Dr`, `osm-w587470452`, `src/landmarks/eastside.ts`, `src/landmarks/index.ts`)**: Built handmade exterior for Blackfoot's largest retail anchor—warm-gray concrete masonry, retail-blue & slate-gray parapet cornice, stepped twin entry portals, cantilevered shopping-cart canopies on steel posts, wide mullioned sliding glass doors, and Garden Center wing (original geometric art, zero copied logos).
- **5 remaining Eastern Idaho State Fairgrounds exhibit barns + flush eave fix (`src/landmarks/fairgrounds.ts`, `src/landmarks/index.ts`)**: Upgraded **Hobbies & Crafts** (`osm-w369580091`), **Needlecraft** (`osm-w369580085`), **Beef Show Barn** (`osm-w369580960`), **Rabbit Barn** (`osm-w1557473147`), and **Swine Barn** (`osm-w369580081`) with `buildFairBarn` (**71 handmade landmarks** total), and fixed `buildFairBarn` to derive its eave trim height from `b.parts` eave measurements so the barn-red cornice hugs low-eave pitched barn roofs cleanly with zero float.
- **16 more verified homes (`data/photo-details.json`)**: Added 16 verified brick, stucco, and wood/vinyl/metal siding exterior records across Horrocks Dr, Riverton Rd, W Center St, Frontage Rd, Henderson Dr, S Stout Ave, S Shilling Ave, Clifford St, Hoff Dr, S Broadway St, E Judicial St, E Alice St, S Meridian St, and Eagle Way (`ms-1eead5cc-5a73`, `ms-6828a4a9-1e1c`, `ms-39d03949-618c`, `lidar-4321_-14347`, `ms-ea4b0f15-9c0d`, `ms-bf5b45f7-a7cd`, `ms-3a6c95e7-5ab5`, `ms-1e0b77a2-39c6`, `ms-5a194a93-298b`, `ms-4d113c45-3e15`, `osm-w1459595772`, `ms-7361d9a1-d438`, `ms-746a3565-48a4`, `ms-e945e11d-6056`, `ms-2ac367c7-6bd6`, `ms-4d45ae4a-5e27`), passing **100+ verified buildings** (**102 total**, strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 315.8k tris / 93 MB; `medium` 112 draws / 483.2k tris / 109 MB; `high` 116 draws / 483.8k tris / 134 MB (~16.2k headroom below 500k); `4.83 MB` first download; `1.08 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 25 December 2026: I-15 gateway hotels, 3 Fairgrounds exhibit halls (65 handmade total) & 8 more verified homes (86 total)

- **Best Western Blackfoot Inn (`osm-w620988124`) & open drive-under porte-cochère (`osm-w620988123`, `src/landmarks/eastside.ts`, `src/landmarks/index.ts`)**: Built handmade exterior from verified Blackfoot exterior photos—light warm-gray horizontal lap siding, rustic brown-tan river-stone wainscot, crisp white corner trim, rhythmic 2-story hotel windows with PTAC units, glazed central lobby behind the open drive-under pitched-gable porte-cochère on four river-stone-base white square columns (zero copied logos).
- **Super 8 by Wyndham Blackfoot (`osm-w1227149678`, `src/landmarks/eastside.ts`, `src/landmarks/index.ts`, `src/layers/props.ts`)**: Built handmade exterior from verified Blackfoot photos—warm cream-beige lap siding, deep red-brown brick corner pilasters & ground wainscot, dark espresso drive-under porte-cochère canopy on pale tan piers, glazed lobby doors, upper lobby window, and 2-story hotel windows with PTAC grilles, plus cleared the false lidar vehicle-row fence from the front parking lot (`[-1243.2, -742.0, 28.0]` in `FenceLayer`).
- **3 more Eastern Idaho State Fairgrounds exhibit halls (`src/landmarks/index.ts`)**: Upgraded **Merchant Square** (`osm-w369580079`), **Bazaar** (`osm-w369580095`), and **Light Horse Barn** (`osm-w369580087`) with `buildFairBarn`, bringing Blackfoot 3D to **65 handmade landmarks** total.
- **8 more verified homes (`data/photo-details.json`)**: Added verified brick and lap/vinyl/metal siding exterior records across N Ash St, W Center St, N Oak St, N Fisher St, S University Ave, Collins St, N Broadway St, and NE Main St (`ms-bbecd56e-e7af`, `ms-ce64ce0d-c05c`, `ms-b0d81a40-a620`, `ms-5938c84a-e236`, `ms-180cb995-1698`, `osm-w1158083503`, `ms-6fb6a608-bc24`, `ms-b5e4c357-4b6c`), bringing `data/photo-details.json` to **86 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 315.9k tris / 93 MB; `medium` 112 draws / 483.3k tris / 109 MB; `high` 116 draws / 483.9k tris / 134 MB (~16.1k headroom below 500k); `4.83 MB` first download; `1.08 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 25 December 2026: Downtown bank corner & drive-thru annex (59 handmade total) & 6 more verified homes (78 total)

- **Downtown bank corner (`230 W Bridge St`, `osm-w1377900289`) & drive-thru annex (`45 S Ash St`, `osm-w1377900290`, `src/landmarks/eastside.ts`, `src/landmarks/index.ts`)**: Added handmade exteriors for both structures (**59 handmade landmarks** total) from verified exterior photos:
  - Main bank building (`osm-w1377900289`): warm tan-buff vertically ribbed concrete masonry, pale concrete plinth, deep cantilevered ribbed flat canopy fascia with dark-bronze coping supported by 6 square masonry columns framing 5 symmetrical bays on W Bridge St (and 3 bays on S Ash St), tall dark-bronze curtain-wall window bays with bronze spandrel bands, and a centered recessed glazed entrance vestibule (zero copied corporate logos).
  - Drive-thru annex (`osm-w1377900290`): matching tan-buff ribbed cantilevered canopy fascia with flush dark-bronze coping on twin masonry piers framing the wide dark-bronze teller glass bay.
- **6 more verified homes (`data/photo-details.json`)**: Added verified brick, siding, metal-roof, and shingle-roof exterior records across N Broadway St, S Stout Ave, W Pacific St, E Bridge St, and W Judicial St (`osm-w1093146972`, `ms-b90d30dc-7d75`, `ms-8d6093c7-7b56`, `ms-59214110-037e`, `ms-82f1f6aa-913e`, `lidar--1007_85`), bringing `data/photo-details.json` to **78 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 315.9k tris / 93 MB; `medium` 112 draws / 482.9k tris / 109 MB; `high` 116 draws / 483.5k tris / 134 MB (~16.5k headroom below 500k); `4.83 MB` first download; `1.07 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 24 December 2026: Kesler's Market (57 handmade total), Municipal Swimming Pool identity fix, clear Fire Station apron & 4 more verified homes (72 total)

- **Fire Station apron tree clearance (`data/photo-details.json`)**: Added `[248.5, -175.8, 6.8]` to `clearTrees`, removing the two lidar-detected trees standing in front of the Blackfoot Fire Department Station (`ms-84eefbd4-c69f`) apparatus bay doors while keeping flanking street trees intact.
- **Kesler's Market (`201 N Meridian St`, `osm-w1417631606`, `src/landmarks/eastside.ts`, `src/landmarks/index.ts`)**: Added handmade exterior for Blackfoot's iconic neighborhood grocery (**57 handmade landmarks** total) with warm cream stucco, full-width cantilevered charcoal/white shopping canopy on slim white steel columns, wide glazed storefront windows & central sliding double doors, and its retro sky-blue, crimson-red & cream-yellow pole marquee sign (original geometric art, no copied logos).
- **Blackfoot Municipal Swimming Pool (`osm-w120480128`, `src/landmarks/eastside.ts`, `src/landmarks/index.ts`)**: Corrected `osm-w120480128` to match its verified OSM identity (`Blackfoot Swimming Pool`) with warm red-brown running-bond brick, pale concrete coping & plinth, recessed white-framed glazed entry, brushed-metal title band, and high natatorium clerestory windows.
- **4 more verified homes (`data/photo-details.json`)**: Added verified lap/metal siding, brick, and metal-roof exterior records across W Center St, S Meridian St, and N University Ave (`ms-7bcd9e65-8c78`, `ms-3e71fb30-cd6f`, `ms-6d737bbc-95bc`, `ms-639dcc09-2b05`), bringing `data/photo-details.json` to **72 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 316.0k tris / 93 MB; `medium` 112 draws / 482.4k tris / 109 MB; `high` 116 draws / 483.0k tris / 134 MB (~17.0k headroom below 500k); `4.83 MB` first download; `1.07 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 24 December 2026: Cross-tile civic plaza fence cleanup, Senior Center & Fire Station (56 handmade total) & 3 more verified homes (68 total)

- **Cross-tile civic plaza lidar fence cleanup (`src/layers/props.ts`)**: Added cross-tile exclusion zones for the US Post Office (`165 W Pacific`) and City Hall (`157 N Broadway`) plazas in `FenceLayer`, removing stray chain-link and wood lidar hedge segments from the Post Office front lawn.
- **2 more handmade downtown civic landmarks (`src/landmarks/eastside.ts`, `src/landmarks/index.ts`)** — **56 handmade landmarks** total:
  - **Bingham County Senior Citizens Center** (`20 E Pacific St`, `osm-w369590785`): cream-beige horizontal lap siding, vertical cedar entry accent wall, white-framed glazed double entry doors with sidelights, dark flanking windows, concrete walkway with wrought-iron handrail, and tall white flagpole.
  - **Blackfoot Fire Department Station** (`225 N Ash St`, `ms-84eefbd4-c69f`): pale buff brick masonry, dark ribbed metal roof fascia, red-trimmed overhead apparatus bay doors with vision glass, glazed office entry with crimson `FIRE` transom header, and red front-lawn fire hydrant.
- **3 more verified homes (`data/photo-details.json`)**: Added verified wood-siding, brick, and metal-roof exterior records across N Spruce St and E Bridge St (`ms-4ce46b82-5f95`, `ms-7c16c153-369b`, `ms-49f4eb59-89db`), bringing `data/photo-details.json` to **68 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 316.0k tris / 93 MB; `medium` 112 draws / 482.4k tris / 109 MB; `high` 116 draws / 483.0k tris / 134 MB (~17.0k headroom below 500k); `4.83 MB` first download; `1.07 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 24 December 2026: 4 civic & school landmarks (54 handmade total), Jensen Grove Pavilion upgrade, landmark fence clearance & 7 more verified homes (65 total)

- **4 handmade Blackfoot civic & school landmarks (`src/landmarks/eastside.ts`, `src/landmarks/index.ts`)**: Added grounded exteriors from verified public photos (bringing the city to **54 handmade landmarks** total):
  - **United States Post Office – Blackfoot Main** (`165 W Pacific St`, `osm-w448205176`): 1936 PWA Moderne buff-tan brick, stepped Art Deco attic parapet, 5-bay classical pilaster colonnade with two-story grid windows & dark bronze spandrels, wide concrete entry steps, twin bronze pedestal lamps, and tall white flagpole.
  - **Bingham Memorial Hospital** (`98 Poplar St`, `osm-w1093146976`): pale stucco wings wrapped with signature bright teal-turquoise ribbed metal canopies, terracotta-red brick main entrance tower with limestone arched header, translucent teal atrium skylight, glazed ground-floor wings, and twin white flagpoles.
  - **Blackfoot Performing Arts Center** (`870 S Fisher Ave`, `osm-w120480128`): warm tan split-face brick/block, limestone plinth & cornice bands, pale round colonnade columns, and projecting evergreen-teal pitched entry gables with dark arched fanlights.
  - **Donald D. Stalker Elementary School** (`991 W Center St`, `osm-w1579470837`): mid-century blonde/buff brick, flat cantilevered white entry canopy over recessed glazed vestibule, crisp horizontal silver-white aluminum sun-louver shading fins over 2-story classroom ribbon windows, and tall white flagpole.
- **Jensen Grove Park Pavilion upgrade (`src/landmarks/park.ts`)**: Grounded from verified park shelter photo (clearing the `PHOTO: pavilion` backlog mark) — added projecting crossed timber ridge beams at both gable peaks, galvanized steel waterside deck railings, and extended the concrete platform foundation cleanly into the lakebed.
- **Civic landmark front-plaza lidar fence clearance (`src/layers/props.ts`)**: Added a `HANDMADE` landmark perimeter buffer in `FenceLayer` to clear false lidar hedge/shrub fence fragments from civic lawns and plazas (such as the US Post Office front lawn).
- **7 more verified homes (`data/photo-details.json`)**: Added verified brick, stucco, wood/metal siding, and metal roof exterior records across E Walker St, S Shilling Ave, N Shilling Ave, W Sexton St, S Fisher Ave, E Judicial St, and E Alice St (`osm-w1459606069`, `ms-0a0f9ab2-7971`, `ms-05478639-9e15`, `ms-7ced4827-7ac7`, `ms-49894d8c-2a0f`, `ms-7452e72a-81b1`, `ms-d7f606ec-1a80`), bringing `data/photo-details.json` to **65 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 316.0k tris / 93 MB; `medium` 111 draws / 482.6k tris / 109 MB; `high` 116 draws / 483.2k tris / 134 MB (~16.8k headroom below 500k); `4.83 MB` first download; `1.07 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 23 December 2026: Blackfoot City Hall & Public Library (50 handmade landmarks), front-sited chapel steeples & 3 more east-side homes (58 total)

- **Blackfoot City Hall & Public Library (`osm-w448205395`, `src/landmarks/eastside.ts`, `src/landmarks/index.ts`, `src/landmarks/downtown.ts`)**: Built handmade exterior from verified 157 N Broadway St photo (**50 handmade landmarks** total, clearing the `PHOTO: City Hall` backlog mark) with warm gray-tan 2-story stucco wings, rhythmic dark vertical windows, projecting cream-sand entry pavilion, terracotta-tan arched fanlight surround & dark lunette glass over glazed double doors, red-brown brick monument sign wall with concrete cap, and tall white flagpole.
- **Front-sited chapel steeples (`src/landmarks/eastside.ts`)**: Moved the tapered white belfry and spire forward (`frontReach * 0.48`) toward the street-facing chapel gable on all 4 Blackfoot neighborhood chapels (`osm-w591894496`, `osm-w591894501`, `osm-w369719252`, `osm-w1380042125`) so the white steeple pops cleanly above the front roofline while staying within `landmarks.test.ts` height bounds.
- **3 more verified east-side homes (`data/photo-details.json`)**: Added verified brick and metal-siding exterior records along E Walker St and Rich Ln (`osm-w1459605982`, `osm-w1459606035`, `osm-w1093146448`), bringing `data/photo-details.json` to **58 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` — `types`, `build`, `test`, `budgets`, `smoke` 100% pass)**: `low` 77 draws / 316.0k tris / 93 MB; `medium` 112 draws / 481.9k tris / 109 MB; `high` 116 draws / 482.5k tris / 134 MB (~17.5k headroom below 500k); `4.83 MB` first download; `1.06 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 23 December 2026: Galvanized silver street-sign masts, 4 Blackfoot neighborhood chapels (49 handmade total), S Spruce polish & 4 more east-side homes (55 total)

- **Galvanized silver-gray street-sign posts & overhead mast arms (`src/layers/props.ts`)**: Fixed the post UV slice to sit strictly inside cell 0 (`v = 0.975..0.992`, `#9aa0a6`) after doubling the atlas height to `2048 px`, eliminating the green tint on sign posts and overhead arterial mast arms so they match the galvanized street lights beside them.
- **4 handmade Blackfoot neighborhood chapels (`src/landmarks/eastside.ts`, `src/landmarks/index.ts`)**: Added `buildChapel` for 4 named meetinghouses across Clifford St, Teton Rd, Highland Dr, and N 380 W (`osm-w591894496`, `osm-w591894501`, `osm-w369719252`, `osm-w1380042125` — **49 handmade landmarks** total) with warm red-tan brick, pale stone plinth, white-columned covered entry portico, tall narrow white-trimmed chapel windows, and tapered white steeples.
- **S Spruce St hardware storefront polish (`src/landmarks/eastside.ts`)**: Tightened the crimson roof fascia flush to the storefront corners and added neat stacked outdoor garden-center pallets along the right apron.
- **4 more verified east-side homes (`data/photo-details.json`)**: Added verified brick and metal-siding/metal-roof exterior records across E Walker St, Rich Ln, and S Shilling Ave (`osm-w1459605995`, `osm-w1459598212`, `osm-w1459606000`, `ms-66774672-a77c`), bringing `data/photo-details.json` to **55 verified buildings** (strictly anonymous IDs).
- **Budgets (`types`, `build`, `test`, `budgets`, `smoke` — 100% pass)**: `low` 77 draws / 316.0k tris / 93 MB; `medium` 112 draws / 481.6k tris / 109 MB; `high` 116 draws / 482.2k tris / 134 MB (~17.8k headroom below 500k); `4.82 MB` first download; `1.06 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 23 December 2026: 360° Hawker rotunda wrap, overhead arterial street signs, Ace Hardware & 6 more east-side homes (51 total)

- **360° Hawker Funeral Home rotunda wrap (`src/landmarks/eastside.ts`)**: Switched from 4-cardinal edge filtering to a full 360° loop over every exterior edge of the rotunda footprint so the crisp white stone plinth, continuous classical white cornice, corner brick pilasters, 2-story chapel windows, decorative medallions, and upper oval frieze dormers wrap seamlessly across all 18 curved facets with zero bare diagonal brick gaps.
- **Overhead arterial mast-arm street name signs (`src/layers/props.ts`)**: Added sleek galvanized overhead cantilever mast arms (`5.45 m` high, extending `3.8 m` over the street) carrying wide `2.64 m × 0.42 m` reflective highway-green street-name blades at major Blackfoot arterial crossings (Main, Bridge, Shilling, Fisher, Broadway, Judicial, Rich, Walker, Alice, Meridian, Harmony, Lynn, Spruce, University) with zero extra draw calls.
- **Hardware store landmark (`osm-w1282536082`, `src/landmarks/eastside.ts`, `src/landmarks/index.ts`)**: Added handmade storefront at 51 S Spruce St (**45 handmade landmarks** total) with pale cool-gray stucco, crimson roof fascia coping, tall pitched central gable entrance tower with recessed glazed double-door vestibule, red-and-white striped awnings, and clean geometric trim (no corporate logos).
- **6 more verified east-side homes (`data/photo-details.json`)**: Added verified exterior finish & roof records across SE Main St (including the historic 1891 Dubois Mansion), E Judicial St, E Francis St, S University Ave, and S Spruce St (`ms-ea05a544-4759`, `ms-002720d6-8c42`, `ms-762c0d24-cd96`, `ms-73518885-7ee0`, `ms-bc52292e-1464`, `ms-82e290a3-63a1`), bringing `data/photo-details.json` to **51 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` / `smoke` 100% pass)**: `low` 77 draws / 316.0k tris / 93 MB; `medium` 112 draws / 481.5k tris / 109 MB; `high` 116 draws / 482.1k tris / 134 MB (~17.9k headroom below 500k); `4.82 MB` first download; `1.06 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 23 December 2026: Landmark pole clearance, Hawker rotunda upgrade, I.T. Stoddard Elementary, legible street name signs & 8 more east-side house matches (45 total)

- **Parking-lot light pole clearance (`src/layers/streetscape.ts`)**: Added a landmark clearance buffer around all `HANDMADE` buildings so seeded dual-head commercial lot light poles no longer stand in front of landmark facades (High School, Rupe's, White Eagle, Hawker, 6th Grade Center, I.T. Stoddard, Courthouse, Fairgrounds).
- **Hawker Funeral Home rotunda upgrade (`src/landmarks/eastside.ts`)**: Replaced the jagged gabled lidar roof with the historic flat-parapet red-brown brick rotunda drum, subtle octagonal roof dome cap behind the parapet, vertical brick pilasters, white-trimmed 2-story chapel windows, and signature upper oval frieze dormers wrapped around the curved facets.
- **I.T. Stoddard Elementary (`osm-w120480129`, `src/landmarks/eastside.ts`, `src/landmarks/index.ts`)**: Added handmade mid-century buff brick schoolhouse with taller gym wing, recessed dark teal-green glazed entry portal, curtain-wall classroom wing with teal spandrels, pale concrete plinth, and front flagpole (**44 handmade landmarks** total).
- **Street name signs upgrade (`src/layers/props.ts`, `src/config.ts`)**: Doubled `SignLayer` canvas atlas to `2048×2048` (**127 unique street-name slots**, fixing blank grey overflow when >63 street names load in view), enlarged high-contrast highway-green blades (`2.08 m × 0.295 m` on `3.46 m` posts) with stronger dusk reflectivity, and extended `signRange` to `180 / 280 / 380 m`.
- **8 more verified east-side houses (`data/photo-details.json`)**: Added verified exterior finish & metal/shingle roof records across S Shilling Ave, S University Ave, S Fisher St, S Stout Ave, SE Main St, and Rich Ln (`ms-5d10be30-0599`, `ms-03881f90-7181`, `ms-6e8b09b3-264e`, `ms-187f9787-6b6d`, `ms-c176fbf9-3a5e`, `ms-e9fa9aad-12e0`, `ms-5bc78e9a-3099`, `ms-f89a2cbc-315e`), bringing `data/photo-details.json` to **45 verified buildings** (strictly anonymous IDs).
- **Budgets (`npm run check` 100% pass)**: `low` 77 draws / 315.7k tris / 93 MB; `medium` 112 draws / 481.0k tris / 108 MB; `high` 116 draws / 481.6k tris / 134 MB (~18.4k headroom below 500k); `4.82 MB` first download; `1.05 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 23 December 2026: East-of-tracks landmarks (High School, 6th Grade Center, Hawker, White Eagle, Rupe's) & Rich Ln / Main St house matches

- **5 handmade east-of-tracks landmarks (`src/landmarks/eastside.ts`, `src/landmarks/index.ts`)**: Added grounded exterior landmark builds (bringing the city to **43 handmade landmarks** total):
  - **Blackfoot High School** (`osm-w120480131`): warm tan brick, limestone plinth, rhythmic 2-story classroom ribbon windows, cantilevered silver-blue corrugated steel Student Center canopy, Bronco-green entry portal & curtain wall, and bronze Bronco monument with granite donor tablets.
  - **Blackfoot Heritage 6th Grade Center** (`osm-w444659722`): historic 2-story red-tan brick, raised stone basement plinth and parapet coping, projecting central entry pavilion with maroon double doors & transom plaque, brick pilasters, and 3-gang white-framed classroom windows with stone lintels.
  - **Hawker Funeral Home** (`osm-w591894507`): heritage red-brown brick, white stone base, flush classical white eave cornice, projecting central entry bay with white surround and arched pediment medallion, and white-trimmed chapel windows.
  - **Rupe's Burgers** (`osm-w444659984`): warm tan brick core, wrap-around bright turquoise-blue drive-in canopy with white soffit & slim white steel posts, walk-up glass front, and retro pole-mounted white/blue striped marquee sign (original art, no copied logos).
  - **White Eagle Drive-Thru** (`osm-w444659720`): cream stucco store with crimson-red roof fascia, drive-thru side awning, and projecting SE Main St red/white/charcoal fuel canopy with glowing soffit, 4 silver columns, and 2 fuel pump islands with red bollards (no corporate logos).
- **Rich Ln & S Shilling Ave house matching (`data/photo-details.json`)**: Added 4 verified exterior finish & roof records (`osm-w1459598274`, `ms-2e00cbf4-bb51`, `ms-897efd59-85b8`, `ms-32aab3e5-0f39`), bringing `data/photo-details.json` to **37 verified buildings** (6 full street-photo facades + 31 verified finish/roof records).
- **Budgets (`npm run check` 100% pass)**: `low` 77 draws / 315.8k tris / 82 MB; `medium` 112 draws / 482.4k tris / 97 MB; `high` 114 draws / 482.3k tris / 122 MB (~17.7k headroom below 500k); `4.82 MB` first download; `1.05 MB` largest file; `0` console errors; `0` reference photos in `dist/`.

## 23 December 2026: 13 more Zone A/B house matches (33 total), front-yard fence trim, pitched sheds & continuous pole corridors

- **Batch Zone A & Zone B house matching (`data/photo-details.json`)**: Added 13 more verified exterior finish & metal-roof records across Harmony Dr, Danielle Way, Country Ave, Fullmer Ln, Rich Ln, Packer Dr, Berrett Dr, and York Dr (`osm-w1459606001`, `osm-w1459605949`, `osm-w1459606048`, `osm-w1459605911`, `osm-w1459606053`, `osm-w1459598133`, `osm-w1459598174`, `osm-w1459598114`, `osm-w1459598169`, `osm-w1459598113`, `osm-w1459598118`, `ms-a427f22c-b441`, `osm-w1459598093`), bringing `data/photo-details.json` to **33 verified Zone A/B buildings** (6 full street-photo facades + 27 verified finish/roof records).
- **Front-yard lidar fence filtering (`src/layers/props.ts`)**: Extended `FenceLayer` to sample 3 points along each lidar fence segment against both measured driveway aprons (`< 3.6 m`) and house front-lawn setback zones (`+0.25..22 m` ahead of each house's street-facing wall), dropping false front-yard intrusions while keeping side- and back-yard fences intact.
- **Pitched roofs, overhangs & corner trim on sheds (`src/engine/house.ts`)**: Increased shed roof overhangs (`0.14 m` → `0.28 m`), converted flat lidar roofs on small residential sheds (`< 65 m²`) into clean low-pitch gables, and added crisp corner trim boards so street-visible sheds read as real Idaho outbuildings instead of flat crates.
- **Continuous multi-block residential power corridors (`src/layers/streetscape.ts`)**: Upgraded residential utility pole wiring from isolated 2-pole pairs to continuous 2-neighbor chains along street tangents, plus tile-edge continuation spans for boundary poles so overhead 3-wire lines no longer stop abruptly at tile seams.
- **Budgets (`npm run check` 100% pass)**: `low` 77 draws / 315.3k tris / 82 MB; `medium` 112 draws / 482.4k tris / 97 MB; `high` 114 draws / 482.3k tris / 122 MB (~17.6k headroom below 500k); `4.82 MB` first download; `0` console errors; `0` reference photos in `dist/`.

## 23 December 2026: 6 more Zone A/B house matches, fence cleanup & 3-wire power poles

- **Zone A & Zone B house matching (`data/photo-details.json`)**: Added 2 full street-photo facades — `osm-w1459598092` (Zone A cool slate-blue/gray ranch with crisp white trim, black shutters, covered front porch, dark door, and white right garage door) and `osm-w1459606080` (Zone B 2-story pale beige stucco & tan brick home with central covered portico, wood front door, and symmetrical upper/lower windows) — plus 4 verified exterior finish/roof records (`osm-w1459598131`, `osm-w1459605969`, `osm-w1459605915`, `osm-w1459605944`), bringing `data/photo-details.json` to **20 verified Zone A/B buildings** (6 full street-photo facades + 14 verified finish/roof records).
- **Lidar fence cleanup & visual upgrade (Backlog #9, `src/layers/props.ts`)**: Filtered short isolated lidar fence noise (`< 3.4 m`) and false runs intruding across measured driveway aprons (`< 3.0 m`), replaced bulky 4-face posts with crisp 2-crossed-quad posts (50% fewer post triangles city-wide), and added top cap rails to vinyl, wood, and chain-link fences.
- **Power poles, insulators, transformers & 3-wire lines (Backlog #10, `src/layers/props.ts`, `src/layers/streetscape.ts`)**: Upgraded mapped OSM power poles and transmission towers with porcelain insulators, pole-mounted distribution transformers, and sagging 3-wire overhead conductors; upgraded residential wooden utility poles (`streetscape.ts`, seeded decoration along blocks where OSM has no pole within 18 m) with 3 pin insulators, ~28% distribution transformers, and sagging 3-wire block spans.
- **Budgets (`npm run check` 100% pass)**: `low` 77 draws / 314.5k tris / 82 MB; `medium` 112 draws / 481.1k tris / 97 MB; `high` 114 draws / 481.0k tris / 122 MB (~19k triangle headroom below 500k); `4.82 MB` first download; `0` console errors; `0` reference photos in `dist/`.

## 22 December 2026: organic ground blending, triangle headroom & 6 more Zone A/B house matches

- **Organic lawn/soil ground transitions (`src/engine/materials.ts`)**: Added 2-tap world-space domain-warped NAIP sampling and noise-dithered surface-class transitions in `groundMaterial` so rectangular 4×4 aerial texture blocks disappear on close-up residential lawns while concrete driveways remain razor-sharp (0 extra draw calls).
- **Zone A & Zone B house matching (`data/photo-details.json`)**: Added 1 full street-photo split-level facade in Zone B (`osm-w1459605902` — sage-gray siding, dark brick split-level wing, entry stoop & dark door, wide living window, red-brown brick accent bay, and right covered carport) plus 5 verified exterior finish / metal-roof records across Harmony Dr, Packer Dr, and York Dr (`osm-w1459598245`, `osm-w1459598139`, `ms-a7a6d0be-2280`, `osm-w1459605943`, `osm-w1459605979`), bringing `data/photo-details.json` to **14 verified Zone A/B buildings**.
- **Triangle budget headroom (`src/config.ts`, `src/layers/trees.ts`, `src/layers/streetscape.ts`)**: Trimmed mid-LOD far-edge trees (`0.88` → `0.82` budget cap) and simplified low-poly foundation shrubs & driveway vehicle undercarriages, pulling peak `medium` and `high` triangles down by ~10k (`medium`: `485.7k`, `high`: `485.6k`, `low`: `319.2k` — ~14.4k headroom below 500k).

## 22 December 2026: Jensen Grove features, commercial roofs & Harmony/Lynn house matching

- **Real-phone speed test verified (Backlog #1)**: Owner's Android phone (Qualcomm Adreno 750, `825×814 @2.25`, `tier: high (auto)`) measured **60 fps / 17 ms p95** across all three tiers (`low`, `medium`, `high`) and all three heavy views (`a-street`, `b-over`, `potato`), `1.3 s` first view, peak `100` draws / `423k` tris / `198 MB` GPU mem, `0` errors.
- **Jensen Grove Park (Backlog #4, `src/landmarks/park.ts`)**: Added concrete skate park (split quarter pipe with gap rail, opposing banked quarter pipe, central funbox, steel grind rail, manual pad), sloped concrete boat ramp & floating timber/composite dock with gangway and pilings next to the lakeside pavilion, sandy swimming beach with orange swim-area marker buoys and green-roofed life-jacket loaner kiosk, and sand beach volleyball pit — anchored to OSM/lidar shoreline coordinates and exterior photos.
- **Commercial strip roofs & parking lots (`src/engine/house.ts`, `src/layers/streetscape.ts`)**: Added dark parapet coping rims, lean galvanized rooftop HVAC units with louvered tops, and frosted skylight hatches on large flat-roof commercial buildings, plus sparse tall dual-head commercial parking-lot light poles with warm dusk ground glow pools (seeded decoration, never shown as real building data).
- **Harmony Dr & Lynn Dr house matching (`data/photo-details.json`)**: Added 1 full street-photo facade match in Zone A (`osm-w1459598233` — red-brown brick ranch with crisp white fascia, dark front door, 3-pane picture window, white side door, and cream double garage door) plus 5 exterior finish / metal-roof records across Harmony Dr and Lynn Dr (`osm-w1459598239`, `osm-w1459598207`, `osm-w1459598173`, `osm-w1459605954`, `osm-w1459605916`), bringing `data/photo-details.json` to **8 verified Zone A/B buildings**.
- **Budgets (`npm run check` 100% pass)**: `low` 77 draws / 323k tris / 82 MB; `medium` 112 draws / 496k tris / 98 MB; `high` 114 draws / 495k tris / 123 MB; `4.82 MB` first download; `0` console errors; `0` reference photos in `dist/`.

## 22 December 2026: style guide & Harmony Drive walking-height pass (items 1–4, 7)

Created `docs/STYLE.md` grounded in public Blackfoot, Idaho reference imagery and completed the first stylized quality pass (verified on Harmony Drive walking height and dusk, awaiting owner approval before expanding to landmarks and horizon):

| Item | Change |
| --- | --- |
| Trees (item 1) | Replaced dark round blobs with 5 Southeast Idaho species shapes (cottonwood with high canopy clearance & pale furrowed bark, columnar poplar, blue/Engelmann spruce, Rocky Mountain juniper, small ornamental), crisp 512×256 airy foliage atlas, sunlit varied greens, and ~45–50% fewer triangles per tree. |
| Ground (item 2) | Added near-camera (0–45 m) stylized surface classification in `groundMaterial` (irrigated lawn, dry high-desert grass, gravel/soil, concrete) stripping aerial purple/pale smears, blending smoothly back to NAIP aerial at 45–115 m. |
| Streets (item 3) | Replaced oversized repeated asphalt crack loops with clean weathered Southeast Idaho asphalt, warm pale concrete sidewalks/curbs with subtle 1.6 m expansion joints, and a lightweight seeded streetscape layer (`src/layers/streetscape.ts`). |
| Houses (item 4) | Added deeper 0.55 m house roof overhangs with shaded soffits, covered front entry porches with slim posts & 2-step stoops, dusk porch sconces, 3D window sills/trim casings, brick/metal chimneys, roof vents, and gable attic vents. |
| Light, sky & dusk (item 7) | Tuned daytime sun warmth, high-altitude azure sky, drifting multi-layered cumulus clouds, and legible rose-indigo twilight with glowing amber windows, porch sconces, and cobra-head street lights + warm ground pools. |

### Seeded decoration (never shown as real building data)

Listed explicitly per project rules (`src/layers/streetscape.ts`, deterministic per building/intersection ID):
- Foundation shrubs along residential house fronts (~72% of houses)
- Roadside mailboxes (~62% of houses with driveways)
- Sparse rolling curbside trash bins (~18% of houses with driveways)
- Sparse stylized sedans and pickup trucks parked on measured driveways (~16% of houses)
- Intersection cobra-head street lights with dusk ground pools (at OSM intersection positions)
- Sparse mid-block wooden utility poles with sagging wires

## 22 December 2026: ready for photos

Houses can now be corrected from photos without the raw data: `data/photo-details.json`, `npm run house`, `npm run look`, `docs/PHOTOS.md`. The file is empty: no house on Harmony or Lynn is confirmed yet. Tests cover the format, left-to-right order, and that no photo is committed.

Fixed on the way: some walls lost all their doors and windows because of a rounding gap at the corner. Houses with a blank street side: 260 before, 7 now, of 5,659.

## 22 December 2026: M3, ground, kerbs, tools

| Item | State |
| --- | --- |
| Speed tuning | Tools done, phone not measured. View, Speed test times three heavy views at each quality level (about a minute) and opens the Report. The Report also lists speed by quality and mode, quality changes and time to first view. The app starts on the quality level it settled on last time. |
| Landmarks | 21 downtown buildings, the depot with the giant potato, and 10 Jensen Grove structures are handmade. Tests check that each front fits its wall. |
| House colours | Tap a building, Set colour. It shows at once, stays on that phone, and goes out with the Report. 92 buildings on photographed streets have colours from sunlit street photos. |
| Lawn stains | Shadows are now predicted from the exact sun position. The photo date is known, so only the time of day is fitted, per 500 m block. Filled ground takes its colour from clean lawn or, downtown, pavement. |
| Kerbs | Kerbs and sidewalks slope down over 1.2 m beside each driveway, and where a road without kerbs begins. |

Also: one demolished building removed (`osm-w1408881505`, an empty lot in June 2024), 121 poles and signs beside shops no longer drawn as trees, fences cut back to 2 m behind the kerb.

### Landmarks: what could not be verified

- **Nuart Theater front**: no street photo shows it. Built from its 1978 National Register description; proportions are inferred.
- **Real murals**: three original placeholder pictures stand in for them. Two are where a photo shows a mural (alley behind Main Street); one on Judicial Street is a guessed place.
- **Depot**: track side and most of the south end are not in any photo, so those walls are plain.
- **Jensen Grove**: roof shapes, shelter heights and play platforms are from lidar. Posts, tables, hoops and colours of play equipment are inferred. Skate park bowls are drawn flat. Boat ramp, dock, beach and splash pad have no sourced position, so they are missing.
- **Shop signs**: only a few are lettered; the rest are blank boards. Businesses change.

## 22 December 2026: M1 and M2

Done: data pipeline, whole city, zones A and B, orbit/walk/drive, places menu, time and season, tap to inspect, report, quality tiers, streaming, checks.

### Data

| | Count | Note |
| --- | --- | --- |
| Buildings | 10,025 | 1,343 OSM, 4,567 Microsoft, 4,115 traced from lidar (tagged inferred, mostly sheds and garages) |
| Heights | 9,887 lidar | 138 use a default because trees hide the roof |
| Trees | 59,519 found, 121 dropped as poles | position, height and crown width from lidar |
| Fences | about 24,300 runs | from lidar; material inferred; 1,991 doubtful runs dropped |
| Driveways | 3,089 of 5,659 houses | found in the aerial photo |
| Street signs | 534 | names from OSM, exact corner inferred, 1.5 times real size |

All data hosts were reachable. No domain needs to be allowed. Overpass mirrors and Geofabrik failed on their side, so OSM came from the OSM API.
Zone house list and open questions: `docs/ZONE-HOUSES.md`.

### Metrics (worst view, limit in brackets)

| Tier | Draw calls (150) | Triangles (500k) | Estimated GPU memory (250 MB) |
| --- | --- | --- | --- |
| Low (6 views) | 67 | 309k | 79 MB |
| Medium (16 views, 3 sizes) | 92 | 480k | 130 MB |
| High (16 views, landscape phone) | 98 | 480k settled, 490k in one frame after a jump | 119 MB |

The tree layer trims its farthest trees when the whole scene nears the triangle limit. Before that, downtown reached 518k on high.

First download 4.8 MB of 8 MB. Largest file 1.0 MB of 20 MB. `dist/` is 60 MB in 1,772 files.

No phone has been measured. Frame rates in the cloud mean nothing for a phone.

### Checked

- Projection within 1 mm of PROJ; no mirroring; outlines sit on roofs in the aerial photo in both zones.
- Touch test: menus, walk, drive, tap, report, winter, tile freeing, lost graphics context.
- Draws without errors in WebKitGTK 2.52. Not tested on an iPhone.

### Known errors

- Wall colour, windows, doors, trim and porch steps are guesses outside downtown. No street photos exist for either zone.
- Parked cars from the photo are painted flat on some lots, and a few left pink or purple smears on downtown sidewalks.
- A few fences stand too close to the kerb, for example a dark one near the north end of Harmony Drive.
- Some short fence runs downtown and at the fairgrounds may be vehicles or railings.
- Mono-pitch and flat roofs are over-used on complex houses; dormers are missing.
- The fairgrounds, Historical Museum and courthouse are data-only models until M4.
- Road markings are typical, not surveyed.
- Zoomed out, the change from detailed to simple tiles is visible, most on the low tier.
- Anything built after the 2023 lidar is missing.
- OSM and the Census both spell it "Lynn Drive"; the brief says "Lyn". Signs say LYNN DR.

### Phase 2 & Phase 3: Landmarks, Real Horizon & Southeast Idaho Landscape (`feat/phase2-landmarks`)
- **Landmarks (`src/landmarks/courthouse.ts`, `museum.ts`, `fairgrounds.ts`)**: Built handmade models grounded in public exterior photos while keeping measured lidar footprints and heights:
  - **Bingham County Courthouse (`osm-w1287391972`)**: Warm cast-stone walls, precast concrete ribbon-window bands, recessed glass lobby, sloped ribbed cream entry awning, 2nd-story curtain wall, monumental stone entrance pier, and front flagpole.
  - **Bingham County Historical Museum (`osm-w369717709`)**: Dark basalt/lava-rock lower story, gray-blue shingled upper story, 4 white Tuscan porch columns, white rooftop porch balustrade with finials, centered concrete steps, paired roof dormers, and stone chimney.
  - **Eastern Idaho State Fairgrounds (`osm-w369580077`, `osm-w369580082`, `osm-w369580089`, `osm-w369580090`)**: Cream stucco Park St main entrance with twin terracotta-trimmed towers and arched steel marquee truss (original non-logo art), covered Grandstand with stepped bleachers, press box and arena floodlights, plus cream/barn-red Livestock Pavillion and Harvest Place exhibit halls.
- **Real 360° Horizon (`src/data/horizonProfile.ts`, `src/engine/horizon.ts`)**: Built-time elevation profile from open Copernicus DEM / USGS 3DEP data (180 azimuths plus exact summits of Big Southern Butte, Middle Butte, East Butte, Cedar Butte, Mount Putnam, Taylor Mountain, and Scout Mountain), rendered in 1 draw call (~720 triangles) with atmospheric perspective, ridge shading, winter snow caps, and dusk silhouette.
- **Southeast Idaho Landscape & Intersections (`src/engine/materials.ts`, `src/layers/streetscape.ts`)**: Stylized outer apron farmland (irrigated crop greens, golden wheat/stubble, sagebrush plain), richer glacial-teal Snake River/canal water reflections, and pale concrete ADA corner ramp pads with ochre tactile strips at mapped intersections.

### Street-Level Photo Matching & Visual Polish (`feat/street-level-polish`)
- **Street-level house matches (`data/photo-details.json`)**: Added verified exterior colors, finishes, and measured street-front openings for 2 Zone B homes (`osm-w1459606072`, `osm-w1459606043`) from public exterior photos (`source: "street photo"`). Remaining Harmony Drive (61) and Lynn Drive houses stay seeded guesses until owner photos or reports are added.
- **Nuart Theater (`src/landmarks/downtown.ts`)**: Verified and updated `osm-w1408881500` against exterior photos (stepped cream terra-cotta pilasters, Art Deco checkerboard frieze medallions, widened marquee, white-framed ground storefronts) and cleared its `PHOTO:` mark.
- **Parking lots, Fairgrounds infield & mid-ground (`src/engine/materials.ts`)**: Extended clean near-ground stylization to 95–225 m and added paved-lot and sandy-beach surface classes to remove blocky aerial blotches around the Courthouse, Fairgrounds, and Jensen Grove.
- **River, canal & lake banks (`src/layers/props.ts`)**: Extracted true OSM/lidar water boundary edges in `WaterLayer` to add sloped sand/cobble riparian shoreline collars along the Snake River, canals, and Jensen Grove.
