// My colors and fonts, from the same file that's published to
// assets.bensoyka.com/brand.json. The website loads it from there.
import brand from "../../../assets/brand.json";

export const { colors, photographyColors, fonts } = brand;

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
