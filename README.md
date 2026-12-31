# Earth

A single-player, browser-based open world built on the real planet. Pick a point on the globe, then walk, drive or fly from there under the weather and sunlight that place has right now. Kenosha, Wisconsin is the first city built in detail.

**Play:** https://earth.kshot.tech/

## Develop

Needs Node 22.12 or newer (`.nvmrc` pins 22; CI runs 22).

```sh
npm install
npm run dev      # local server
npm test         # unit tests
npm run build    # static site in dist/
```

Pushing to `main` publishes the site with GitHub Pages. 3D models live in `public/models/` (format in [docs/MODELS.md](docs/MODELS.md)).

Share card: `public/og-card.jpg` (1200x630), wired as `og:image` / `twitter:image` (`summary_large_image`) at https://earth.kshot.tech/og-card.jpg.

Photo textures: `public/tex/`, made from CC0 textures by [Poly Haven](https://polyhaven.com) with `tools/textures/pack.py`. The Light setting does not load them.
