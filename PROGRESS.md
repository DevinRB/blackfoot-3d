# Progress

## 22 December 2026: M1 and M2

Done: data pipeline, whole city, zones A and B, orbit/walk/drive, places menu, time and season, tap to inspect, report, quality tiers, streaming, checks.

### Data

| | Count | Note |
| --- | --- | --- |
| Buildings | 10,026 | 1,344 OSM, 4,567 Microsoft, 4,115 traced from lidar (tagged inferred, mostly sheds and garages) |
| Heights | 9,888 lidar | 138 use a default because trees hide the roof |
| Trees | 59,519 | position, height and crown width from lidar |
| Fences | 24,323 runs | from lidar; material inferred; 1,967 doubtful runs dropped |
| Driveways | 3,089 of 5,659 houses | found in the aerial photo |
| Street signs | 534 | names from OSM, exact corner inferred, 1.5 times real size |

All data hosts were reachable. No domain needs to be allowed. Overpass mirrors and Geofabrik failed on their side, so OSM came from the OSM API.
Zone house list and open questions: `docs/ZONE-HOUSES.md`.

### Metrics (worst view, limit in brackets)

| Tier | Draw calls (150) | Triangles (500k) | Estimated GPU memory (250 MB) |
| --- | --- | --- | --- |
| Low (4 views) | 67 | 305k | 78 MB |
| Medium (14 views, 3 sizes) | 95 | 481k | 128 MB |
| High (14 views, landscape phone) | 98 | 481k | 116 MB |

First download 4.8 MB of 8 MB. Largest file 0.95 MB of 20 MB. `dist/` is 60 MB in 1,772 files.

No phone has been measured. Frame rates in the cloud mean nothing for a phone.

### Checked

- Projection within 1 mm of PROJ; no mirroring; outlines sit on roofs in the aerial photo in both zones.
- Touch test: menus, walk, drive, tap, report, winter, tile freeing, lost graphics context.
- Draws without errors in WebKitGTK 2.52. Not tested on an iPhone.

### Known errors

- Wall colour, windows, doors, trim and porch steps are guesses everywhere. No street photos exist for either zone.
- Some dark or pale stains remain on lawns where trees and shadows were removed from the photo.
- Parked cars from the photo are painted flat on some lots.
- Some short fence runs downtown and at the fairgrounds may be vehicles or railings.
- Mono-pitch and flat roofs are over-used on complex houses; dormers are missing.
- All six landmarks are data-only models until M3 and M4.
- Kerbs end abruptly at driveways. Road markings are typical, not surveyed.
- Zoomed out, the change from detailed to simple tiles is visible, most on the low tier.
- Anything built after the 2023 lidar is missing.
- OSM and the Census both spell it "Lynn Drive"; the brief says "Lyn". Signs say LYNN DR.
