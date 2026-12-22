# Blackfoot 3D

Read `docs/SPEC.md` first: it is the owner's brief, word for word. Then `PROGRESS.md` (state, known errors) and `BACKLOG.md` (what to do next, in order).
The owner works from an Android phone: no terminal, no localhost. Commit and push after each working step.

## Commands

| Command | Does |
| --- | --- |
| `npm ci` | install |
| `npm run check` | types, tests, build, budgets, touch smoke test. Must pass before a PR. About 2 minutes |
| `npm run shots` | 16 views at 3 sizes into `shots/latest`. `--only b-street --size phone --season winter --tier high` narrow it; `--baseline` writes `shots/baseline` |
| `npm run house -- find "501 N Maple St"` | building ID, sides and state for an address, `lat,lon` or ID. `todo` lists what still needs a photo |
| `npm run look -- <ID> --photo reference/x.jpg` | one side of a building beside its photo, in `shots/latest/` |
| `npm run webkit` | draws the build in WebKitGTK (`apt-get install webkit2gtk-driver xvfb`) |
| `npm run data:fetch` | download raw data to `data/raw` (gitignored, several GB) |
| `npm run data:build` | rebuild `public/tiles`. `bash pipeline/run.sh build tiles audit` runs single steps |

A full `shots` run takes minutes in the cloud: use `--only` while working. Look at the images; stats alone do not show errors.

## Layout

- `pipeline/` Python. fetch, lidar grids, imagery, features (OSM), buildings, street (facade colours from Mapillary, needs a token), objects (trees, fences, driveways), tiles, audit, textures.
- `public/tiles/` committed output. `t/` near tiles (250 m), `g/` their ground textures, `c/` far chunks (2 km), `apron` horizon.
- `src/config.ts` every tunable number: tiers, budgets, distances, colours.
- `src/layers/` one module per layer, all with `load(unit) / unload(unit) / update(frame) / dispose()`.
- `src/engine/` streaming, materials, house builder, controls, places, sky. `src/ui/` DOM interface. `src/landmarks/` handmade models by building id: `kit.ts` (frames, facades), `downtown.ts`, `depot.ts`, `park.ts`. Fronts are measured in metres from the left end of the wall.
- `data/photo-details.json` what photos show: colours, finish, doors and windows. Read by the app itself, no pipeline run. Format and workflow: `docs/PHOTOS.md`.
- `data/overrides.json` hand corrections, applied by the pipeline and never overwritten. For shape, height, removal and false trees (`clear`).
- `data/address-ranges.json` Census number ranges per block (`pipeline/addresses.py`). Used by `npm run house` only.

## Conventions

- Local metres: +X east, -Z north, Y up (true elevation). Origin is the OSM place node. `src/geo.ts` and `pipeline/common.py` must agree; `tests/geo.test.ts` checks both against PROJ.
- Never invent geometry silently. Every building has `tag` (sourced, inferred, handmade), `src` and `hs` (where the height came from). Wall colours, windows and doors are guesses unless `data/photo-details.json`, a street photo or a handmade model says otherwise.
- The repository is public: no photo of a home, no list of house numbers. Refer to houses by building ID. `PHOTO:` in the code marks what waits for a photo.
- No resident names or property records. No runtime map APIs or keys. `reference/` photos never reach `dist/`.
- Decals (roads, walks) are cut to the terrain triangles in `tiles.py`. If the terrain step changes, `height()` there and `cell()` in `world.ts` must change together.
- Build meshes with `Mesher`; it packs int16 around the mesh centre so nothing can wrap at a tile edge.
- Cloud Chrome renders in software. Never quote its fps as phone performance.
- UI: grayscale plus `#7a424a`, monospace body, sans headings, 1px borders, square corners, no shadows, 44 px targets.

## Hosting

GitHub Pages: `.github/workflows/pages.yml` publishes every merge to `main` at https://devinrb.github.io/blackfoot-3d/ (the owner turns Pages on once: Settings, Pages, Source, GitHub Actions). The branch is not published until it is merged.

Any other static host works too. Build command `npm run build`, output `dist`, Node 22. Paths are relative, so any sub-folder works.
