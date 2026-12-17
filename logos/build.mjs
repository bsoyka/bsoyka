// Builds every logo in assets/logo from the shapes in parts/ and the colors in
// colors.json. Each shape exists once, so a change to one reaches every logo.
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { finished } from "node:stream/promises";
import { Resvg } from "@resvg/resvg-js";
import paper from "paper/dist/paper-core.js";
import PDFDocument from "pdfkit";

paper.setup(new paper.Size(1, 1));

const here = new URL("./", import.meta.url);
const out = new URL("../assets/logo/", here);
const colors = JSON.parse(await readFile(new URL("colors.json", here), "utf8"));

/** Loads the paths in a part, each as { name, shape } */
const load = async (part) => {
  const svg = await readFile(new URL(`parts/${part}.svg`, here), "utf8");
  return [...svg.matchAll(/<path class="([^"]+)" d="([^"]+)"/g)].map(
    ([, name, d]) => ({ name, shape: new paper.CompoundPath(d) }),
  );
};

/** Copies a shape, then scales and moves it */
const place = (shape, x, y, scale = 1) => {
  const copy = shape.clone();
  copy.transform(new paper.Matrix(scale, 0, 0, scale, x, y));
  return copy;
};

/** Drops the invisible specks that combining shapes can leave behind */
const clean = (shape) => {
  for (const path of [...(shape.children ?? [])]) {
    if (Math.abs(path.area) < 0.5) path.remove();
  }
  return shape;
};

/** Turns several shapes into one, with no overlaps left inside it */
const merge = (shapes) =>
  clean(shapes.reduce((all, shape) => all.unite(shape)));

const shapes = (part) => part.map(({ shape }) => shape);

// --- Ben Soyka Photography ---------------------------------------------------

const ben = merge(shapes(await load("ben")));
const syka = merge(shapes(await load("s-yka")));
const photography = shapes(await load("photography"));
const ring = await load("ring");

const aperture = await load("aperture");
const find = (name) => aperture.find((piece) => piece.name === name);
find("blue").shape = clean(
  find("blue").shape.subtract(find("yellow").shape),
);

const titles = { main: "O", blue: "Blue", purple: "Purple", magenta: "Magenta" };
Object.assign(titles, { red: "Red", orange: "Orange", yellow: "Yellow" });

/** The aperture as a layer: one piece per color, or a single merged piece */
const apertureLayer = (palette, x = 0, y = 0, scale = 1) => {
  const pieces = aperture.map(({ name, shape }) => ({
    name: titles[name],
    shape: place(shape, x, y, scale),
    fill: palette[name],
  }));
  const oneColor = new Set(pieces.map(({ fill }) => fill)).size === 1;

  return oneColor
    ? {
        name: "Aperture",
        shape: merge(pieces.map(({ shape }) => shape)),
        fill: palette.main,
      }
    : { name: "Aperture", pieces };
};

const word = (name, fill, ...pieces) => ({ name, shape: merge(pieces), fill });

const photographyLogos = {
  // Just the aperture
  icon: (palette) => ({
    width: 870.82,
    height: 870.82,
    layers: [apertureLayer(palette)],
  }),

  // Everything in a row, with the aperture as the "O"
  horizontal: (palette) => ({
    width: 1920,
    height: 735,
    layers: [
      word("Ben Soyka", palette.main, ben, syka),
      apertureLayer(palette, 936.183, 146.275, 0.370112),
      word("Photography", palette.main, ...photography),
    ],
  }),

  // The same letters on three lines, with "Photography" spaced more tightly
  stacked: (palette) => ({
    width: 1057.13,
    height: 1057.13,
    layers: [
      word(
        "Ben Soyka",
        palette.main,
        place(ben, -82.91, 40.79),
        place(syka, -768.89, 299.61),
      ),
      apertureLayer(palette, 167.291, 445.887, 0.370112),
      word(
        "Photography",
        palette.main,
        ...photography.map((letter, index) =>
          place(letter, -305.31 - 24.187 * index, 277.28),
        ),
      ),
    ],
  }),

  // For website headers and other small spaces. "Photography" is as wide as the
  // name, so it's still readable at sizes where it would vanish in the others.
  header: (palette) => {
    const name = place(merge([ben, syka]), 0, 0);
    const { left, right, top, bottom } = name.bounds;
    const tight = merge(
      photography.map((letter, index) => place(letter, -24.187 * index, 0)),
    );
    const scale = (right - left) / tight.bounds.width;
    const gap = 0.24 * (bottom - top);

    return {
      width: Math.ceil(right - left),
      height: Math.ceil(bottom - top + gap + tight.bounds.height * scale),
      layers: [
        word("Ben Soyka", palette.main, place(name, -left, -top)),
        apertureLayer(palette, 936.183 - left, 146.275 - top, 0.370112),
        word(
          "Photography",
          palette.main,
          place(
            tight,
            -tight.bounds.left * scale,
            bottom - top + gap - tight.bounds.top * scale,
            scale,
          ),
        ),
      ],
    };
  },

  // The name in a circle around the aperture
  circle: (palette) => {
    const letters = shapes(ring.filter(({ name }) => !name.includes("arc")));
    return {
      width: 2048,
      height: 2048,
      layers: [
        word("Ben Soyka", palette.main, ...letters.slice(0, 8)),
        apertureLayer(palette, 207.258, 207.258, 1.875801),
        word("Photography", palette.main, ...letters.slice(8)),
        word(
          "Arcs",
          palette.main,
          ...shapes(ring.filter(({ name }) => name.includes("arc"))),
        ),
      ],
    };
  },
};

const solid = (color) =>
  Object.fromEntries(
    Object.keys(colors.photography.light).map((name) => [name, color]),
  );

const photographyPalettes = {
  "on-light": colors.photography.light,
  "on-dark": colors.photography.dark,
  black: solid("#000000"),
  white: solid("#ffffff"),
};

// --- Ben Soyka ---------------------------------------------------------------

const { blue, teal, lightTeal, ink, white } = colors.personal;

const [stem, bowl] = shapes(await load("b"));
const [name] = shapes(await load("name"));

const letter = (stemFill, bowlFill, x = 0, y = 0, scale = 1) => ({
  name: "b",
  pieces: [
    { name: "Stem", shape: place(stem, x, y, scale), fill: stemFill },
    { name: "Bowl", shape: place(bowl, x, y, scale), fill: bowlFill },
  ],
});

const tile = (background, stemFill, bowlFill) => [
  {
    name: "Tile",
    shape: new paper.CompoundPath({
      children: [new paper.Path.Rectangle(new paper.Rectangle(0, 0, 100, 100), 22)],
    }),
    fill: background,
  },
  letter(stemFill, bowlFill, 19.4, 20, 0.6),
];

const square = (layers) => ({ width: 100, height: 100, layers });

const beside = (nameFill) => ({
  width: 485,
  height: 100,
  layers: [
    ...tile(blue, white, lightTeal),
    { name: "Ben Soyka", shape: place(name, 118.6, 75, 0.74), fill: nameFill },
  ],
});

const personalLogos = {
  // The default
  "tile-blue": square(tile(blue, white, lightTeal)),
  // For blue backgrounds and photos
  "tile-white": square(tile(white, blue, teal)),
  // Beside the name
  "horizontal-on-light": beside(ink),
  "horizontal-on-dark": beside(white),
  // The letter alone, for one-color printing
  "mark-black": square([word("b", "#000000", stem, bowl)]),
  "mark-white": square([word("b", white, stem, bowl)]),
};

// --- Files -------------------------------------------------------------------

const longestSide = 2048;

const pathData = (shape) => shape.getPathData(null, 2);

// Illustrator reads a layer's name from its ID, with underscores for spaces
const id = (layer) => `id="${layer.name.replaceAll(" ", "_")}"`;

const toSvg = ({ width, height, layers }) => {
  const path = (piece, indent) =>
    `${indent}<path ${id(piece)} fill="${piece.fill}" d="${pathData(piece.shape)}"/>`;

  const body = layers.map((layer) =>
    layer.pieces
      ? `  <g ${id(layer)}>\n${layer.pieces.map((piece) => path(piece, "    ")).join("\n")}\n  </g>`
      : path(layer, "  "),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">\n${body.join("\n")}\n</svg>\n`;
};

const savePdf = async (file, title, { width, height, layers }) => {
  const pdf = new PDFDocument({
    size: [width, height],
    margin: 0,
    // A fixed date keeps unchanged logos from looking changed in git
    info: { Title: title, CreationDate: new Date(0) },
  });
  const stream = pdf.pipe(createWriteStream(file));

  // PDFKit has no layers of its own, so add them as optional content groups
  const groups = layers.map((layer) => {
    const group = pdf.ref({ Type: "OCG", Name: new String(layer.name) });
    group.end();
    return group;
  });
  pdf.page.resources.data.Properties = Object.fromEntries(
    groups.map((group, index) => [`Layer${index}`, group]),
  );
  pdf._root.data.OCProperties = { OCGs: groups, D: { Order: groups, ON: groups } };

  layers.forEach((layer, index) => {
    pdf.addContent(`/OC /Layer${index} BDC`);
    for (const { shape, fill } of layer.pieces ?? [layer]) {
      pdf.path(pathData(shape)).fill(fill);
    }
    pdf.addContent("EMC");
  });

  pdf.end();
  await finished(stream);
};

const save = async (folder, title, logo) => {
  const file = (extension) => new URL(`${folder}/${title}.${extension}`, out);
  const svg = toSvg(logo);
  await writeFile(file("svg"), svg);

  const mode = logo.width >= logo.height ? "width" : "height";
  const image = new Resvg(svg, { fitTo: { mode, value: longestSide } });
  await writeFile(file("png"), image.render().asPng());

  await savePdf(file("pdf"), title, logo);
  console.log(`${folder}/${title}`);
};

for (const folder of ["photography", "personal"]) {
  await rm(new URL(folder, out), { recursive: true, force: true });
  await mkdir(new URL(folder, out), { recursive: true });
}

for (const [title, logo] of Object.entries(photographyLogos)) {
  for (const [variant, palette] of Object.entries(photographyPalettes)) {
    await save("photography", `${title}-${variant}`, logo(palette));
  }
}

for (const [title, logo] of Object.entries(personalLogos)) {
  await save("personal", title, logo);
}
