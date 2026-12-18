# Brand guide

A reference for my personal brand and Ben Soyka Photography: logos, colors, fonts, and how the two
fit together. It's a static [Astro](https://astro.build) page meant for `brand.bensoyka.net`, where
Cloudflare Access only lets me in.

## Making changes

- **Colors and fonts:** edit [`assets/brand.json`](../assets/brand.json). Merging to `main` also
  publishes it at `assets.bensoyka.com/brand.json` and rebuilds my website, which uses it too.
- **Logos:** change them in [`logos`](../logos). The guide loads them from `assets.bensoyka.com`, so
  it shows new ones once they're published, without another deploy.
- **The personal brand and how the two fit together:** `src/pages/index.astro`
- **Photography:** one page per topic in `src/pages/photography`, listed in `src/lib/pages.ts`
- **The frame around every page:** `src/layouts/Guide.astro`

Photography's session colors (`photographySessions`) and action color (`photographyAction`) are
in `brand.json` too, so soyka.photos and `studio` read the same values as the guide. Contrast
numbers on the color page are worked out from them on each build.

The colors inside the logos are separate, in [`logos/colors.json`](../logos/colors.json).

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the guide locally |
| `npm run build` | Builds it to `dist` |
| `npm run deploy` | Builds it and deploys it to Cloudflare |
