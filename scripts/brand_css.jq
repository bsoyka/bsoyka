# Turns assets/brand.json into the CSS variables at the top of brand.css. A
# role's light color can be the name of a brand color, like "paper". brand.css is
# for my own small tools, so it takes the personal fonts.
. as $brand
| $brand.fonts.personal as $fonts
| def resolve: $brand.colors[.].hex // .;
  def roles($theme; $indent):
    $brand.roles | to_entries | map("\($indent)--\(.key): \(.value[$theme] | resolve);") | join("\n");
"@layer brand {
  :root {
    color-scheme: light dark;
    --font-sans: \"\($fonts.sans.name)\", system-ui, sans-serif;
    --font-display: \"\($fonts.display.name)\", var(--font-sans);
    --font-mono: \"\($fonts.mono.name)\", ui-monospace, monospace;
\($brand.colors | to_entries | map("    --brand-\(.key): \(.value.hex);") | join("\n"))
\(roles("light"; "    "))
  }

  @media (prefers-color-scheme: dark) {
    :root {
\(roles("dark"; "      "))
    }
  }
}
"
