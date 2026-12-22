# SPEC (original project prompt, verbatim)

Build a geographically accurate, explorable 3D replica of Blackfoot, Idaho in Three.js. It must run well in Android Chrome and also work in iOS Safari and on desktop. I develop entirely from an Android phone using Claude Code cloud sessions. I cannot run terminal commands or reach your localhost.

FIRST
- Save this whole prompt as docs/SPEC.md and commit it.
- Test access to every data source. If a host is blocked, list the exact domains I must allow, then continue with what works.
- Commit and push after each working step. This VM can be reclaimed while idle.

DATA: REAL, NOT INVENTED
- Start with bbox S 43.155, W -112.385, N 43.225, E -112.305. Check it against the OSM city boundary.
- OpenStreetMap via Overpass: roads, buildings, rail, water, land use, parks, POIs.
- Microsoft building footprints or Overture: fill gaps and dedupe.
- Elevation: USGS 3DEP, or AWS Terrarium tiles as fallback.
- USGS NAIP imagery: reference for ground color, roofs and trees.
- Fetch at build time only. No runtime map APIs or keys. Show attribution in the app.
- Never silently invent geometry. Tag buildings "sourced", "inferred" or "handmade".
- Gitignore large raw downloads but keep a script that refetches them. Commit processed tiles so hosting can build without fetching. Keep each file under 20 MB.

STACK
Vite, TypeScript, current Three.js, WebGL2, Playwright. Static output in dist/.

ARCHITECTURE
- pipeline/: fetch -> normalize -> tiles, deterministic and seeded.
- Local meters, origin at city center, +X east, -Z north, with projection tests.
- src/layers/: one module per layer, same load/update/dispose interface.
- data/overrides.json: hand corrections by building ID that survive reruns.
- src/landmarks/: one file per handmade building.
- src/config.ts: all tunable values.

HIGH-DETAIL NEIGHBORHOODS (before landmarks)
- Zone A: Harmony Drive, West and East, near 43.1939, -112.3211
- Zone B: Lyn Drive, near 43.1742, -112.3405
- Cover each full street plus 400 m around it. Extend the bbox if clipped.
- At walking height each street must be recognizable: every house in the data, correct footprint and orientation, plausible roofs, garages, driveways, lawns, fences, sheds, mature trees, correct road shape, readable street signs.
- No plain boxes at close range. Tag guesses "inferred" and list missing houses. No resident names or property records.

LANDMARKS (research each; list what you cannot verify)
1. Idaho Potato Museum, old depot at 130 NW Main St, with the giant potato
2. Historic downtown, with original placeholder murals
3. Jensen Grove park and lake
4. Eastern Idaho State Fair grounds
5. Bingham County Historical Museum
6. Bingham County Courthouse
Also: Snake River, I-15, rail line, airport, farmland edge.

EXPERIENCE
- Orbit, walk and drive modes; teleport menu with both zones and all landmarks.
- Touch: one-finger orbit, pinch zoom, two-finger pan. Walk/drive uses a left thumbstick, with right-side drag to look. Also support mouse and keyboard.
- Time-of-day slider and summer/winter toggle.
- Tap a building for ID, source, height and tag.
- "Report" button: copies the view URL, selected building ID, device info and performance stats so I can paste them to you.
- 44 px tap targets, safe areas, portrait and landscape, no page scroll.
- UI only: monospace body, sans headings, #f1f2f2 background, #1a1a1a text, #7a424a accent, 1px borders, square corners, no shadows. The city itself should look natural.

PHONE PERFORMANCE
- 30+ fps target, under 150 draw calls and 500k triangles per view, under 250 MB estimated GPU memory, under 8 MB compressed initial download.
- Low/medium/high quality tiers, automatic with manual override. Pixel ratio max 1.5, or 2 on high.
- Stream and dispose tiles; use instancing, LOD and compressed meshes/textures.
- Pause in background and recover from WebGL context loss.
- ?debug=1 shows fps, draw calls, triangles, memory estimate and tier.

VERIFICATION
- `npm run shots`: 14 fixed views, covering an overhead and street level for each zone, a city overhead, downtown, each landmark, the river, and dusk.
- Capture at 412x915, 915x412 and 1440x900. Use the installed Chrome at $CHROME_PATH. Run a WebKit smoke test if it installs.
- Open and inspect the images. Check alignment, mirroring, missing areas, floating buildings, z-fighting and console errors.
- `npm run check`: types, tests, build, budgets.
- Cloud rendering has no real phone GPU. Never claim real-phone fps from it.

FILES FOR FUTURE SESSIONS
CLAUDE.md (commands, conventions, "read docs/SPEC.md"), BACKLOG.md (ranked by impact/effort, each with "done when"), PROGRESS.md (changes, metrics, known errors), shots/baseline/.
Never include reference/ photos in dist/.

MILESTONES
M1 Pipeline, terrain, water, roads, basic buildings, touch orbit, shots
M2 Zones A and B in detail, walk/drive, roofs, trees, inspector, report button
M3 Landmarks 1-3
M4 Landmarks 4-6, lighting, seasons, performance pass

Do M1 and M2 now without stopping between them. Ask only if truly blocked. Finish when `npm run check` passes and you have inspected the screenshots. Push the branch, open a PR, and give me a phone-sized summary: what works, what is inaccurate, what to test, and the top 5 next tasks.
