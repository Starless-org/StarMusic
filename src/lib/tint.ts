/**
 * The app's colour: the ground, the glass, the light behind it and its
 * hairlines, leaning toward one hue the person picked.
 *
 * **Only the hue of the pick is used.** Each surface keeps its own lightness in
 * OKLab and takes a fixed, small chroma, so text keeps the contrast DESIGN.md
 * measured whatever colour is chosen — picking white or neon yellow cannot make
 * a bright ground under Bone text. A grey pick asks for no hue and gets none.
 */

type Lab = [number, number, number];

/** The neutral colour of each token, from `index.css`, and how much hue it takes. */
const DARK = {
  ground: ["#0b0b0f", 0.032],
  night: ["#15151b", 0.045],
  eclipse: ["#24242c", 0.055],
  glass: ["#15151b", 0.05],
  line: ["#ffffff", 0.035],
  "bloom-a": ["#edeae3", 0.085],
  "bloom-b": ["#c4c1c8", 0.1],
} as const;

const LIGHT = {
  ground: ["#d6d1c6", 0.038],
  night: ["#f4f2ed", 0.016],
  eclipse: ["#c4bfb4", 0.045],
  glass: ["#f7f5f0", 0.016],
  "bloom-a": ["#e9e4da", 0.035],
  "bloom-b": ["#ded8cd", 0.045],
} as const;

/** A pick this saturated or more gets the whole chroma of each token. */
const FULL_CHROMA = 0.1;

/** `--tint-d-*` and `--tint-l-*`: `index.css` chooses by the theme on screen. */
export function tintVariables(color: string): Record<string, string> {
  const [, a, b] = toLab(color);
  const chroma = Math.hypot(a, b);
  const strength = Math.min(1, chroma / FULL_CHROMA);
  const hue = Math.atan2(b, a);
  const tinted = (base: string, amount: number) => {
    const c = amount * strength;
    return toRgb([toLab(base)[0], c * Math.cos(hue), c * Math.sin(hue)]);
  };

  const variables: Record<string, string> = {};
  for (const [theme, table] of [
    ["d", DARK],
    ["l", LIGHT],
  ] as const) {
    for (const [name, [base, amount]] of Object.entries(table)) {
      const rgb = tinted(base, amount);
      // The glass, the lines and the bloom are channels: each use adds its alpha.
      variables[`--tint-${theme}-${name}`] =
        name === "glass" || name === "line" || name.startsWith("bloom")
          ? rgb.join(" ")
          : `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
    }
  }
  return variables;
}

export const TINT_VARIABLE_NAMES = Object.keys(tintVariables("#808080"));

function toLab(hex: string): Lab {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function toRgb([L, a, b]: Lab): number[] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => {
    const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, v)) * 255);
  });
}
