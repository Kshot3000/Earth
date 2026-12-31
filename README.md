**[Play now](https://earth.kshot.tech/)** — Open world built on the real Earth, in the browser, with live weather and sunlight. Kenosha, WI is built in detail. A Windows Unreal Engine version is in progress.

[![Earth: a playable world in your browser](public/og-card.jpg)](https://earth.kshot.tech/)

# Earth

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Play: earth.kshot.tech](https://img.shields.io/badge/play-earth.kshot.tech-2ea44f.svg)](https://earth.kshot.tech/)

A single-player, browser-based open world built on the real planet. Pick a point on the globe, then walk, drive, bike or fly from there under the weather and sunlight that place has right now. Kenosha, Wisconsin is the first city built in detail.

**Play:** https://earth.kshot.tech/

## Features

- Pick any point on the globe, or start in Kenosha, then explore on foot, by bike, by car or by light plane.
- Live weather from Open-Meteo and live sun and moon positions for that place and the real clock. Rain, snow, fog, wet roads and night lighting follow those readings.
- Kenosha is baked from open map data: real streets, building footprints, the harbor, beaches and the airport. Everywhere else is built live from OpenStreetMap as you arrive.
- Traffic, people on the sidewalks and aircraft overhead. Parked cars and bikes are shared, so you can borrow any of them.
- Talk to people, give someone a ride, deliver a parcel, or pick up litter on beaches. Helping earns Goodwill; careless driving loses it. There are no weapons.
- Keyboard, mouse, gamepad and touch. Graphics can be set to light, standard or high. The menu can also override weather and time of day.

## Controls

| Input | Action |
| --- | --- |
| W A S D or arrow keys | Move, steer, fly |
| Mouse | Look around |
| E | Talk, get in, get out, pick up |
| Shift | Run, more throttle |
| Space | Jump, brake |
| C | Change camera |
| H | Horn |
| M or Esc | Menu |
| 1–9 | Choose a talk option |

Flying: hold W on the runway until about 60 mph, then S to lift off. In the air S climbs, W dives, A and D bank.

On a phone or tablet, drag to look, use the stick to move, and tap Use, Jump and Menu. A gamepad uses the left stick to move, the right stick to look, A to jump or brake, X or Y to use, B for the horn, the right bumper to change camera, and Start for the menu.

## Roadmap

A Windows version in Unreal Engine is in progress.

## Develop

```sh
npm install
npm run dev      # local server
npm test         # unit tests
npm run build    # static site in dist/
```

Pushing to `main` publishes the site with GitHub Pages. 3D models live in `public/models/` (format in [docs/MODELS.md](docs/MODELS.md)).

Share card: `public/og-card.jpg` (1200x630), wired as `og:image` / `twitter:image` (`summary_large_image`) at https://earth.kshot.tech/og-card.jpg.

Photo textures: `public/tex/`, made from CC0 textures by [Poly Haven](https://polyhaven.com) with `tools/textures/pack.py`. The Light setting does not load them.
