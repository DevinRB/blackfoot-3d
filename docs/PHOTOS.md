# Improving the model from photos

For an agent that has photos of Blackfoot. You need Node 22 and Chrome. You do not need the raw data, the Python pipeline or any key.

## Rules

- **The repository is public. Never commit a photo.** Put photos in `reference/`, which git ignores. A test fails if one is committed elsewhere.
- Do not send photos to outside services. Phone photos carry the GPS position of a home.
- No names, house numbers, licence plates or people, in data, notes, commits or pull requests. Refer to a house by its building ID.
- Record only what a photo shows. If a side is not visible, leave it out: it stays a guess and the app says so.
- Do not copy real murals or logos. Use the photo for place, size and main colours, and keep our own original art.

## Setup

```bash
npm ci
npm run house -- todo
```

`todo` lists every house facing Harmony (zone A) and Lynn (zone B) with the state of its walls, then every `PHOTO:` mark in the code. If Chrome is not at `/opt/pw-browsers/chromium`, set `CHROME_PATH`.

## One house, step by step

1. **Find the building.** Use the house number from the owner, or the position stored in the photo.

   ```bash
   npm run house -- find "501 N Maple St"
   npm run house -- find 43.19444,-112.34444
   ```

   House numbers are estimated from Census ranges: typically 12 numbers off, so the right house or its neighbour. A GPS position is where the photographer stood, usually across the street. Always compare roof shape, garage side and neighbours with step 2. If you cannot tell which house it is, ask; do not guess.

2. **Compare.** This builds the app, stands in front of the street side and writes `shots/latest/look-<ID>.jpg`, photo above, model below, with a ruler in metres.

   ```bash
   npm run look -- <building ID> --photo reference/IMG_1234.jpg
   ```

   `--facing 181` picks another side, `--dist 20` steps back, `--trees` keeps the trees.

3. **Measure.** `find` prints the width and wall height of each side. Mark the house's left and right corners in the photo; positions between them are proportional if the photo is taken square on. If one part stands back from another, measure each part between its own corners: the farther wall looks smaller. Checks on scale: a front door leaf is about 0.91 by 2.03 m, a single garage door 2.4 to 2.7 m wide, a double one 4.9 m, both 2.1 m high.

4. **Write it down** in `data/photo-details.json`, in the format below.

5. **Look again** with step 2, then run `npm run check`.

## Format

```json
{
  "buildings": {
    "osm-w0000000000": {
      "source": "owner photo",
      "date": "2026-12",
      "wall": "#8a9a9e",
      "finish": "siding",
      "trim": "#f0eee8",
      "door": "#7a2f2a",
      "roof": "#6b5a4e",
      "fronts": [
        {
          "facing": 91,
          "items": [
            { "k": "garage", "x": [0.8, 5.7], "y": [0, 2.15] },
            { "k": "step", "x": [7.0, 9.2], "y": [0, 0.3], "out": 1.4 },
            { "k": "door", "x": [7.6, 8.5], "y": [0.3, 2.35] },
            { "k": "picture", "x": [10.8, 13.0], "y": [0.8, 2.2] },
            { "k": "window", "x": [13.9, 15.0], "y": [1.0, 2.2], "shutters": "#2f3b45" }
          ]
        }
      ]
    }
  },
  "clearTrees": [[612.0, 1765.0, 3]]
}
```

The numbers above are an example, not a real house.

| Field | Meaning |
| --- | --- |
| `source` | Required. `owner photo`, `owner` (told, not shown) or `street photo`. The app shows it on the building card |
| `wall`, `trim`, `door`, `roof` | `#rrggbb`, lower case. Take wall colours from a sunlit, evenly lit patch. Shade reads too dark and too blue |
| `finish` | `siding` `brick` `stucco` `batten` `block` `stone` `cobble` `shingle` `metal` |
| `facing` | Compass direction the side looks to, as printed by `find` |
| `x` | Metres from the **left end of that side, seen from outside** |
| `y` | Metres above the ground at the house |
| `k` | `window` `picture` (wide pane) `door` `garage` `shop` `panel` (a patch with its own colour and finish) `step` `porch` (flat roof on posts; `y` is floor and top of roof) |
| `c`, `shutters`, `out` | Colour of the item, colour of shutters, depth in metres of a step or porch |
| `clearTrees` | `[x, z, radius]` in local metres: trees that are gone. The `x` and `z` of a place are in the page address |

A side listed under `fronts` loses **all** its guessed doors and windows, so list everything visible on it. Sides not listed keep their guesses. Any field may be left out.

Limits: houses with an irregular outline have no sides here (`find` says so); build those in `src/landmarks/`. Buildings already there ignore this file. Roof shape, footprint and height come from lidar. If a photo proves them wrong, or shows a house that is missing or gone, note it in `BACKLOG.md`: that needs `data/overrides.json` and the pipeline.

## Colours the owner picked in the app

The owner taps a house, picks a colour and sends the Report. Save the text to a file, then:

```bash
npm run house -- import reference/report.txt
```

## Landmarks

Handmade models are in `src/landmarks/`. Search for `PHOTO:` to find what each one still needs; delete the mark once a photo has settled it, and correct the `note` that the building card shows.

- **Correct one:** `downtown.ts` holds shop fronts, one entry per building ID, in metres from the left end of the wall. `depot.ts` is the Potato Museum. `park.ts` is Jensen Grove.
- **Add one** (Historical Museum, Courthouse, fairgrounds): get the ID with `npm run house -- find "190 N Shilling Ave"`, write a builder with the pieces in `kit.ts` (`Frame` for free shapes, `Facade` for fronts), and register it in `index.ts`. Start from `buildHouse(...)`, as `depot.ts` does, so the lidar roof and outline stay.
- `tests/landmarks.test.ts` checks that a model stays near its outline, that fronts fit their wall and that no building passes 6,000 triangles.

## Where each thing is applied

| Hook | File |
| --- | --- |
| Reads the data file, types, allowed values | `src/photos.ts` |
| Colours, finish, openings on a house | `src/engine/house.ts`, "openings measured in photos" |
| Order: the owner's pick on this phone, then `photo-details.json`, then the pipeline's colour, then a guess | `src/layers/buildings.ts` |
| Trees that are gone | `src/layers/trees.ts` |
| Rules a machine can check | `tests/photo-details.test.ts` |

New kinds of item (chimney, railing, dormer): add the name to `ITEMS` in `src/photos.ts` and draw it in `place()` in `house.ts`.

## Before you hand over

1. `npm run check` passes. It includes the triangle budget: 500,000 in the heaviest view.
2. You have looked at a `look` picture of every building you changed.
3. `git status` shows no photo.
4. `PROGRESS.md` says how many houses are confirmed and what is still a guess.
5. Open a pull request. The site updates when it is merged to `main`.

## A prompt to start with

> Read AGENTS.md and docs/PHOTOS.md in DevinRB/blackfoot-3d. I am giving you photos of houses and landmarks in Blackfoot, labelled with the house number or place. Put them in reference/ and never commit them. For each photo, find the building, compare it with the model, and record what the photo shows. Start with Harmony and Lynn, then the PHOTO marks in src/landmarks. Ask me when you cannot tell which house a photo shows. Run npm run check, then open a pull request that lists what changed by building ID and what is still a guess.
