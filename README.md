# Blackfoot 3D

An explorable 3D replica of Blackfoot, Idaho, built from open data with Three.js. Orbit, walk or drive on a phone or a computer.

Ground, buildings, roads, trees and fences come from OpenStreetMap, Microsoft building outlines (via Overture), USGS lidar (2023) and USDA aerial photos (June 2021). Downtown fronts are measured from open street photos (Mapillary, June 2024). Elsewhere wall colours, windows and doors are guesses. Tap any building to see where it came from.

Build: `npm ci && npm run build`, then serve `dist/` from any static host. See `CLAUDE.md` for commands, `BACKLOG.md` for what comes next and `docs/PHOTOS.md` for improving houses from photos.

Map data © OpenStreetMap contributors (ODbL). Building outlines: Microsoft, via Overture Maps Foundation (ODbL). Lidar: USGS 3DEP. Imagery: USDA NAIP. Downtown measurements and about 90 wall colours: Mapillary contributors (CC BY-SA); no photo is included. Street number ranges: US Census TIGER/Line.
