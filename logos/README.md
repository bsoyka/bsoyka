# Logos

Generates every logo for both of my brands. The results go in [`assets/logo`](../assets/logo), and
merging to `main` publishes them at `assets.bensoyka.com/logo/<brand>/<name>.<svg|png|pdf>`.

```sh
cd logos
npm ci
npm run build
```

Commit the rebuilt files along with the change. Don't edit anything in `assets/logo` by hand, since
each build replaces it.

## Where things are

| File | Contents |
| --- | --- |
| `parts/` | Every shape, once. The aperture in `aperture.svg` is the same one used in every photography logo |
| `colors.json` | Both brands' logo colors |
| `build.mjs` | Arranges the parts into logos and saves each one as an SVG, PNG, and PDF |

The SVGs and PDFs have only filled shapes, with no strokes, masks, or clipping. Their layers are
named, such as "Aperture", "Ben Soyka", and "Photography".

## Photography

Each logo (`icon`, `horizontal`, `stacked`, `circle`, and `header`) comes in four versions:

| Version | Use |
| --- | --- |
| `on-light` | Full color, on light backgrounds |
| `on-dark` | Full color, on dark backgrounds and photos |
| `black`, `white` | One color, for things like engraving, embroidery, and stamps |

`header` is for website headers and other small spaces, where "Photography" would be too small to read
in the others.

The aperture is also the "O" in "Soyka". Full-color logos have one piece per color, and one-color
logos merge the whole aperture into a single piece, which suits cutting and engraving.

The lettering is saved as shapes, so nobody needs Roca or Journal to use or rebuild the logos. The
[design guide](../photography/design-guide.md) has the fonts and colors.

## Personal

| Logo | Use |
| --- | --- |
| `tile-blue` | The default |
| `tile-white` | On blue backgrounds and photos |
| `horizontal-on-light`, `horizontal-on-dark` | The tile beside my name |
| `mark-black`, `mark-white` | One color, without the tile |
