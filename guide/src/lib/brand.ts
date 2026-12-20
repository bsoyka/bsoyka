// My colors and fonts, from the same file that's published to
// assets.bensoyka.com/brand.json. The website loads it from there.
import brand from "../../../assets/brand.json";

export const { colors, photographyColors, photographySessions, photographyAction, fonts } = brand;

// A role's light color can be the name of a brand color, like "paper"
const resolve = (color: string) =>
    color in colors ? colors[color as keyof typeof colors].hex : color;

/** What each part of a page uses, in light and dark mode */
export const roles = Object.fromEntries(
    Object.entries(brand.roles).map(([key, { light, dark, use }]) => [
        key,
        { light: resolve(light), dark: resolve(dark), use },
    ]),
) as typeof brand.roles;

const declare = (theme: "light" | "dark", indent: string) =>
  Object.entries(roles)
    .map(([key, role]) => `${indent}--${key}: ${role[theme]};`)
    .join("\n");

/** CSS variables for every color and role, which follow the device's theme */
export const cssVariables = `:root {
  color-scheme: light dark;
${Object.entries(colors)
  .map(([key, { hex }]) => `  --brand-${key}: ${hex};`)
  .join("\n")}

${declare("light", "  ")}
}

@media (prefers-color-scheme: dark) {
  :root {
${declare("dark", "    ")}
  }
}`;

// ---------------------------------------------------------------- photography

export type PhotographyColor = (typeof photographyColors)[number] & { deep?: string };

/** A photography color by name, like "Yellow" */
export const photoColor = (name: string): PhotographyColor => {
    const found = photographyColors.find((color) => color.name === name);
    if (!found) throw new Error(`The brand has no photography color "${name}"`);
    return found;
};

/**
 * Each kind of session with the colors a big block of it uses, the same way the website
 * picks them. Yellow is the exception: the darker yellow looks brown, so a grads block is
 * always the bright one, with black text in light mode and the deep one in dark mode.
 */
export const sessions = photographySessions.map((session) => {
    const color = photoColor(session.color);
    const yellow = session.color === "Yellow";
    return {
        ...session,
        swatch: color,
        light: { background: yellow ? color.dark : color.light, ink: yellow ? "#000000" : "#ffffff" },
        dark: { background: color.deep ?? color.light, ink: "#ffffff" },
        /** For thin lines and small text, where a big block would be too much */
        accent: { light: yellow ? color.dark : color.light, dark: color.dark },
    };
});

/** The color for buttons on hover, errors, and anything that says "do this" */
export const action = photoColor(photographyAction);

/** The six colors in the order of the bar, which is also the order in brand.json */
export const barColors = photographyColors.map(({ name }) => name.toLowerCase());

export const photographyCss = `:root {
${photographyColors.map(({ name, light }) => `  --photo-${name.toLowerCase()}: ${light};`).join("\n")}
${photographyColors.map(({ name, dark }) => `  --photo-${name.toLowerCase()}-bright: ${dark};`).join("\n")}
}

@media (prefers-color-scheme: dark) {
  :root {
${photographyColors.map(({ name, dark }) => `    --photo-${name.toLowerCase()}: ${dark};`).join("\n")}
  }
}`;

// ---------------------------------------------------------------- contrast

const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((start) => {
        const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast between two colors. Small text needs 4.5, and big text needs 3. */
export const contrast = (a: string, b: string) => {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
};

/** What a contrast is good enough for */
export const grade = (ratio: number) =>
    ratio >= 4.5 ? "Any text" : ratio >= 3 ? "Big text and shapes" : "Shapes only";
