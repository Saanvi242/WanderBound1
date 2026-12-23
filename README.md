# WanderBound

WanderBound is a study travel simulator powered by a local Cesium 3D Earth, real licensed 3D aircraft models, worldwide geographic indexing, optional live Google Flights schedules, and synthesized cabin soundscapes. It runs locally with Node.js 24, npm, and a WebGL 2 browser supporting 8192-pixel textures.

```sh
npm ci
npm run dev
```

Open http://localhost:5173. Run `npm run build` to type-check (`tsc --noEmit`) and build into `dist/`, then `npm run preview` to serve the production bundle with the local API middleware.

To load live published itineraries in `/api/schedules`, set `SERPAPI_KEY` (and optionally `SERPAPI_CACHE=1`) in `.env` or your environment. Without `SERPAPI_KEY` (or when no published itinerary matches a route), WanderBound computes a physically reasonable **estimated great-circle flight duration** (e.g. `12h 40m` for London → Lima) with accurate IANA timezone conversions, clearly labelled **Estimated** and never presented as a verified airline schedule.

## Experience Overview

- **4-tab navigation**: `Explore`, `My Flight`, `Passport`, and `Journal` (with Travel Atlas, Membership, and Departures inside **Passport**, and Flight History and Collection inside **Journal**). Technical options live in **Settings**.
- **Explore**: Interactive 3D Earth centerpiece with `"Where to today?"`, optional study duration selector (`Any`, `45m`, `1h`, `1.5h`, `2h`, `3h+`), momentum-driven **Spin the globe**, **Search destination**, and **Explore center**. Open-water picks gracefully suggest a nearby destination.
- **Destination Reveal**: Smooth camera zoom, destination photography (or natural regional chart), country and realistic duration (`Published schedule` or `Estimated`), **Prepare for Departure →**, **Spin Again**, and an expandable **Flight details & options** panel for airport switching, dates, live itineraries, and technical metadata.
- **Boarding & Takeoff**: Live simulated airline boarding pass (`SIMULATED STUDY PASS · NOT VALID FOR TRAVEL`), passenger name, study subject, optional goal, custom study duration for estimated flights (or full realistic duration across multiple sessions/days), seat preference, aircraft/break/checklist disclosure, and a short skippable takeoff sequence.
- **Active Study Simulation (7 Perspectives & 7 Live Atmospheres)**:
  - **Window Seat**, **Passenger POV** (with optional folding tray table), and **Business Class** (private suite with dual windows): full-viewport keyed photorealistic cabin plates (`public/cabin/*.webp`) layered over a real-time WebGL atmospheric sky/cloud shader (`src/sky.ts`) and isolated flexing commercial wing (`public/cabin/wing.webp`).
  - **Globe View**: Cesium 3D Earth with visibility-adjusted 3D aircraft synced to focus progress, champagne completed route, and dynamic solar terminator.
  - **Exterior View**: Real third-person 3D GLB aircraft (`A320`, `A350`, `B737`, `B787`) over Earth with drag-to-orbit and `Orbit` / `Chase` views.
  - **Seatback Display**: Recessed in-flight entertainment screen showing route progress, telemetry, and remaining focus time.
  - **Zen Mode**: Uninterrupted full-screen live sky, moving clouds, aurora/rain, wing, and borderless timer.
  - **Atmospheres** (smooth shader crossfade, zero timer reset): `Automatic`, `Golden Morning`, `Above the Clouds`, `Golden Hour`, `Midnight Flight`, `Rainy Departure`, and `Aurora Flight`.
  - **Interactive Cabin Controls & Timer**: Window shade (`0–100%`), cabin lighting dimmer, overhead reading light, left/right window mirror, tray table toggle, timer position (`Centre`, `Top`, `Bottom`, `Hidden`), hide-all-UI (`H`), graphics quality, and reduced motion.
  - **Keyboard Shortcuts**: `Space` (Pause/Resume), `B` (Break), `V` (Cycle views), `F` (Fullscreen), `M` (Toggle audio), `H` (Hide UI), `T` (Cycle timer position).
  - **Sound Design**: Independent seamless Web Audio controls for `Aircraft engine hum`, `Cabin ventilation`, `Gentle rain`, `Brown noise`, `White noise`, `Relaxing ambience`, and optional simulated cabin announcements.
- **Arrival & Rewards**: Brief approach/landing transition followed by destination photography, completed study summary, awarded passport stamp, postcard, and Focus Miles (`1` mile per completed focus minute on eligible arrivals).

## Local Geographic Data

The local API (`server/api.mjs`) reads prebuilt datasets from `data/`:

- `data/world.sqlite` and `data/countries.json`: GeoNames places and country metadata queried by `/api/place`.
- `data/land.json`: Natural Earth land polygons used for territory checks and `/api/chart` regional SVG charts.
- `data/ports.json` and `src/world.json`: 4,134 scheduled IATA airports from OurAirports enriched with IANA time zones via `tz-lookup`.

To rebuild from raw GeoNames (`countryInfo.txt`, `allCountries.zip`), Natural Earth (`map.geojson`), and OurAirports (`airports.csv`) sources:

```sh
python3 server/build.py <geonames-and-natural-earth-dir> <airports.csv>
node server/ports.cjs
```

## Verification

```sh
npm run build        # Type-check and build dist/
npm test             # API, normalization, geography & schedule tests (schedule-test.mjs)
node verify.mjs      # GLB headers, 210 curated routes, polar/date-line & timing accounting
npm run test:browser # Full Playwright E2E suite against localhost:5173 (world-test.mjs)
```

## Credits

- Four [amvlab airliner models](https://github.com/amvlab/aircraft-models) and accompanying fleet images, copyright 2026 amvlab, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (`public/fleet/LICENSE`).
- [Passenger window photograph](https://images.unsplash.com/photo-1436491865332-7a61a109cc05) under the [Unsplash License](https://unsplash.com/license). Ambient beds, rain, brown noise, relaxing synth pad, and cabin chimes are procedurally synthesized locally via Web Audio.
- [Solar System Scope](https://www.solarsystemscope.com/textures/) 8K Earth Day Map, Night Map and Clouds, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [GeoNames](https://www.geonames.org/) and [Natural Earth](https://www.naturalearthdata.com/) for worldwide place resolution, land boundaries, and regional charts.
- [OurAirports airports.csv](https://ourairports.com/data/) public domain.
- Destination photography from [Unsplash](https://unsplash.com/license) for the 15 curated cities listed in `cities.txt`.
- CesiumJS from Cesium GS, Apache 2.0 (no Cesium ion services used).
- Manrope, Cormorant Garamond and IBM Plex Mono via Fontsource under SIL Open Font License 1.1.
