# Blackfoot 3D — Visual Style Guide (`docs/STYLE.md`)

**Goal:** A clean, consistent, slightly simplified stylized 3D replica of Blackfoot, Idaho. Someone who lives in Blackfoot should recognize a street immediately through proportion, tree silhouettes, lawn/asphalt tones, roof shapes, and Southeast Idaho high-desert light—without chasing noisy photorealism.

**Provenance & Privacy:** All observations below are grounded in public reference imagery of Blackfoot, Idaho (aerial town panoramas, residential listings on the Snake River Plain, Bingham County Historical Museum, downtown Blackfoot, and the Blackfoot Mountains / Snake River Plain horizon) plus the existing lidar/NAIP measurements in the repo. No private home photos, house numbers, license plates, or resident names are stored. Each section explicitly marks what is **from reference photos** vs. **assumed / stylized**.

---

## 1. Unified Color Palette (Single Harmonized Palette)

All layers share one slightly warm, sun-drenched high-altitude Southeast Idaho palette (elevation ~1,370 m / 4,500 ft, dry air, crisp shadows):

| Category | Role | Hex (sRGB) | Notes |
| --- | --- | --- | --- |
| **Sky (Midday/Afternoon)** | Zenith / Mid / Horizon | `#3d82d6` / `#78b0e4` / `#dce7f0` | From Blackfoot summer panorama; crisp azure fading to warm pale haze |
| **Sky (Dusk)** | Zenith / Horizon / Afterglow | `#233460` / `#d98766` / `#f0b37a` | Assumed/stylized: legible blue-violet twilight with warm western peach glow |
| **Sun Key** | Afternoon / Golden / Dusk | `#fff3df` / `#ffd096` / `#ff9b5e` | Warm direct key paired with cool sky fill (`#8ab8eb`) |
| **Foliage — Cottonwood** | Sunlit / Mid / Shade | `#82a64c` / `#5e8238` / `#3e5c26` | From photos: airy yellow-green crowns, lighter than current dark olive |
| **Foliage — Poplar** | Sunlit / Mid | `#7ca14a` / `#597a34` | From photos: tall columnar windbreaks, bright silvery-green |
| **Foliage — Spruce** | Sunlit / Mid / Shade | `#4d7463` / `#38594a` / `#263f34` | From photos: Rocky Mountain blue-green spruce, tiered boughs |
| **Foliage — Juniper** | Body / Tip | `#517058` / `#648469` | Assumed from regional flora: dusty sage-blue-green |
| **Foliage — Ornamental** | Sunlit / Mid | `#89ab50` / `#66883c` | From photos: lighter fresh green small yard trees |
| **Bark** | Cottonwood / Ornamental / Spruce | `#8e867c` / `#6d5c4d` / `#5c4c40` | From photos: pale furrowed gray on mature cottonwoods (not near-black) |
| **Ground — Irrigated Lawn** | Base / Sunlit / Shade | `#6d8f3c` / `#82a54b` / `#56752e` | From photos: vibrant warm sunlit bluegrass, no teal/purple NAIP smears |
| **Ground — Dry Grass / Edge** | Base / Tuft | `#b5a57c` / `#9c8c64` | From photos: dry Snake River Plain golden-tan grass |
| **Ground — Gravel / Soil** | Base / Grit | `#a89d8a` / `#8d8372` | From photos: dusty warm tan-gray gravel and dry soil |
| **Streets — Asphalt** | Weathered / Fresh / Gutter | `#787b7f` / `#64676b` / `#b6b2a8` | From photos: medium sun-bleached gray asphalt, pale concrete gutters |
| **Concrete** | Sidewalk / Curb / Driveway | `#d6d2c8` / `#cbc6bc` / `#c8c4ba` | From photos: bright warm-neutral concrete with crisp edges |
| **Walls — Residential Siding** | Cream / Tan / Warm Gray / Sage / Slate | `#ebe6da`, `#dcd3c0`, `#c9c2b4`, `#9eab94`, `#8e9ea6` | From photos + `src/config.ts` refined for Idaho light |
| **Walls — Brick & Stone** | Red-Brown / Buff / Basalt | `#945846`, `#ab7e62`, `#525458` | From photos: classic mid-century ranch brick wainscot & basalt foundations |
| **Trim & Doors** | Trim / Accent Doors | `#f3f1eb`, `#e6e1d5` / `#6f372d`, `#3a4e5c`, `#495d4b` | From photos: crisp off-white eaves/casings, muted heritage front doors |
| **Roofs** | Charcoal / Weathered Brown / Tan / Metal | `#525458`, `#6e6052`, `#8c7f70`, `#b8bec2` | From photos + lidar roof RGB normalized |
| **Dusk Lights** | Window / Porch / Streetlight | `#ffc266` / `#ffcf7d` / `#ffbe64` | Assumed/stylized: warm domestic amber contrasting against cool twilight |

---

## 2. Trees (Species, Proportions & Canopy Clearance)

*Source: Blackfoot residential & aerial photos (species mix, pale cottonwood bark, airy crowns, conical spruces); lidar provides exact position, height `h`, and crown radius `r`.*

1. **Mature Cottonwood / Shade Broadleaf** (`h >= 9 m`, `h / (2r) < 1.55`, non-conifer)
   - Visible furrowed pale-gray trunk rising **32–42% of total height** before primary limbs fork outward—keeping house fronts readable under the canopy instead of hidden behind a solid wall.
   - Airy, multi-lobed crown with finer notched leaf clusters and visible sky/branch gaps.
2. **Columnar / Lombardy Poplar** (`h >= 7 m`, `h / (2r) >= 1.55`, non-conifer)
   - Tall, narrow vertical exclamation-point silhouette (common windbreak and property-line tree in Bingham County). Foliage starts around 18% height and tapers gently at the crown tip.
3. **Blue / Engelmann Spruce** (`conifer`, `h >= 5 m`)
   - Pyramidal tiered boughs starting ~10% above ground, slightly drooping horizontal branches, dusty blue-green needles.
4. **Rocky Mountain Juniper / Evergreen Shrub-Tree** (`conifer`, `h < 5 m`)
   - Compact irregular upright/teardrop evergreen in dusty sage-blue-green, common near yard corners and porches.
5. **Small Ornamental / Maple / Crabapple** (`h < 9 m`, non-conifer)
   - Open vase-shaped branching starting at ~28% height, slender warm-brown trunk, fresh sunlit yellow-green foliage.

**Budget rule:** Reduce per-tree triangle count by ~40–50% vs. baseline (fewer, better-placed finer foliage cards and streamlined branching) so adding street props and house details stays comfortably under the 500k triangle limit.

---

## 3. Ground & Near-Camera Surface Transitions

*Source: Blackfoot aerial/street photos (bright lawns, dry tan shoulders, clean concrete); distance blend is stylized.*

- **0–45 m (Walking Range):** Replace blurry NAIP pixels with clean stylized surface classes derived from NAIP hue/luminance:
  - Irrigated lawn (crisp blade grain + gentle mowing/sun-dapple variation).
  - Dry high-desert grass (warm tan-gold with subtle tuft texture).
  - Gravel / dirt shoulders (clean fine aggregate, stripping NAIP purple/pink chromatic smears).
  - Concrete / paved yards (neutral pale warm gray).
- **45–110 m:** Smooth transition back into enhanced NAIP aerial imagery so distant blocks retain real property patterns.
- **Yard Grounding (Assumed/Seeded Decoration):** Low foundation shrubs (0.5–1.0 m tall) tucked along house fronts and stoop corners so walls meet lawns naturally.

---

## 4. Streets & Suburban Streetscape

*Source: Blackfoot street photos (wide asphalt streets, concrete curb/gutter/sidewalk, overhead power lines, roadside mailboxes); exact placement of decorative items is seeded and tagged as decoration.*

- **Asphalt:** Medium weathered gray (`#787b7f`), fine aggregate grain, subtle wheel-path darkening; remove the oversized looping dark cracks from baseline.
- **Curbs, Gutters & Sidewalks:** Bright warm concrete (`#d6d2c8`), subtle 1.5 m expansion joints on sidewalks, slightly darker concrete gutter pan strip (`#b6b2a8`) along road edges.
- **Street Clutter (Seeded Decoration — never in building inspect data):**
  - **Utility / Power Poles & Wires:** 9.5 m weathered timber poles (`#7a6756`) with crossarms spaced ~42 m along residential street corridors, joined by subtle sagging wire lines.
  - **Street Lights:** 7.2 m galvanized/timber poles with overhanging arms at intersections and mid-block, glowing warm amber at dusk with subtle ground light pools.
  - **Mailboxes:** 1.1 m post-mounted roadside mailboxes near driveways (~65% of houses).
  - **Curbside Bins:** Sparse rolling trash bins (~18% of houses) tucked near driveway aprons.
  - **Parked Cars:** Sparse stylized low-poly sedans and pickup trucks (~14% of driveways/curb edges, muted realistic paint colors, never blocking intersections).

---

## 5. Houses & Residential Architecture

*Source: Blackfoot residential photos (1950s–1980s ranch homes, split-levels, gable/hip roofs, brick wainscots, covered entries); footprints, heights, and roof planes come from lidar.*

- **Roof Overhangs & Eaves:** 0.55 m overhangs on houses with crisp off-white fascia (`0.18 m` tall) and shaded soffits so rooflines cast clean architectural shadows.
- **Roof Details:** Seeded brick or metal chimneys (~45% of pitched roofs), small roof vent stacks, and gable-end louvered attic vents.
- **Porches & Entries:** Upgrade bare concrete stoops to covered front porches or hooded entry porticos (trim fascia roof, slim support posts, 2-step concrete entry, and a warm-glowing porch sconce light at dusk).
- **Windows & Doors:** Crisp 3D-feeling outer trim casings, protruding sills, recessed reflective panes with clean muntin grids, and optional shutters on front facades.
- **Neighborhood Variety:** Mix horizontal lap siding, board-and-batten, stucco, and brick/stone lower wainscots (`0.95 m` high) tuned to Blackfoot's mid-century ranch and suburban mix.

---

## 6. Light, Sky, Clouds & Dusk

*Source: High-desert Idaho sun & sky photos; dusk lighting is stylized for readability.*

- **Daytime Light:** Warm afternoon sun (`#fff3df`) + bright azure sky (`#3d82d6` zenith, `#dce7f0` horizon) + soft multi-layered drifting cumulus clouds + subtle warm-cool hemisphere bounce + subtle foundation contact darkening at wall bases.
- **Dusk (`hour ~ 20:30–21:30`):** Never pitch-black. Deep indigo-blue zenith (`#233460`), warm peach-rose horizon (`#d98766`), readable twilight fill, glowing golden house windows (`#ffc266`), lit front porch sconces, and warm amber street lights with soft ground pools.

---

## 7. Horizon & Landmarks (Subsequent Steps)

- **Horizon (Phase 2 — Pipeline):** Real distant topography from USGS 3DEP elevation ring (Blackfoot Mountains / Taylor Mountain to the ESE, Big Southern / Middle / East Buttes to the WNW, Portneuf / Bannock ranges to the S) rendered as a cheap pale-blue atmospheric distant mesh (`#9eb2ca`).
- **Landmarks (Phase 2):** Handmade models from photos for **Bingham County Historical Museum** (basalt base, gray-blue clapboard upper story, 4-column white porch with balustrade, dormers, twin chimneys), **Bingham County Courthouse**, and **Eastern Idaho State Fairgrounds**.
