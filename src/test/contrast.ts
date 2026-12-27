/// <reference types="node" />
import { readFileSync } from "node:fs";

// Works out colors as the browser draws them, which jsdom cannot do.

const styles = readFileSync("src/index.css", "utf8");
const palette = readFileSync("node_modules/tailwindcss/theme.css", "utf8");
const pattern = readFileSync("public/floral-pattern.svg", "utf8");

/** Red, green, and blue in sRGB, each from 0 to 1. */
export type Color = number[];
export type Theme = "light" | "dark";

const clamp = (color: Color) => color.map((c) => Math.min(1, Math.max(0, c)));

const fromHex = (hex: string): Color => {
  const full = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
};

/** `top` laid over `bottom` with the given opacity. */
export const over = (top: Color, opacity: number, bottom: Color): Color =>
  top.map((c, i) => c * opacity + bottom[i] * (1 - opacity));

function luminance(color: Color): number {
  const [r, g, b] = color.map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contrast ratio as WCAG defines it. */
export function contrast(a: Color, b: Color): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

export const lowestContrast = (color: Color, backgrounds: Color[]) =>
  Math.min(...backgrounds.map((background) => contrast(color, background)));

/** A color of Tailwind's palette, which gives them in OKLCH. */
function tailwindColor(name: string): Color {
  if (name === "white") return [1, 1, 1];
  if (name === "black") return [0, 0, 0];
  const [, l, c, h] = palette
    .match(
      new RegExp(`--color-${name}: oklch\\(([\\d.]+)% ([\\d.]+) ([\\d.]+)`),
    )!
    .map(Number);
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const L = (l / 100 + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l / 100 - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l / 100 - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return clamp(
    [
      4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
      -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
      -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
    ].map((v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)),
  );
}

/**
 * The color and opacity that an element's Tailwind classes give it. The first
 * variant that has a class wins, so list the most specific first.
 */
function classColor(element: Element, kind: "text" | "bg", variants: string[]) {
  const classes = element.getAttribute("class")!.split(/\s+/);
  for (const variant of variants) {
    for (const name of classes) {
      if (!name.startsWith(`${variant}${kind}-`)) continue;
      const found = name
        .slice(variant.length + kind.length + 1)
        .match(/^(white|black|[a-z]+-\d+)(?:\/(\d+))?$/);
      if (found) {
        const opacity = Number(found[2] ?? 100) / 100;
        return { color: tailwindColor(found[1]), opacity };
      }
    }
  }
  throw new Error(`No ${kind} color in "${classes.join(" ")}"`);
}

export const textColor = (element: Element, theme: Theme): Color =>
  classColor(element, "text", theme === "dark" ? ["dark:", ""] : [""]).color;

export const hoverTextColor = (element: Element, theme: Theme): Color =>
  classColor(
    element,
    "text",
    theme === "dark" ? ["dark:hover:", "hover:"] : ["hover:"],
  ).color;

/** An element's background as it looks over each of the colors behind it. */
export function backgroundOver(
  element: Element,
  theme: Theme,
  behind: Color[],
): Color[] {
  const variants = theme === "dark" ? ["dark:", ""] : [""];
  const { color, opacity } = classColor(element, "bg", variants);
  return behind.map((bottom) => over(color, opacity, bottom));
}

/** CSS's hue-rotate filter. */
function rotateHue([r, g, b]: Color, degrees: number): Color {
  const cos = Math.cos((degrees * Math.PI) / 180);
  const sin = Math.sin((degrees * Math.PI) / 180);
  const grey = 0.213 * r + 0.715 * g + 0.072 * b;
  return clamp([
    grey + cos * (r - grey) + sin * (-0.213 * r - 0.715 * g + 0.928 * b),
    grey + cos * (g - grey) + sin * (0.143 * r + 0.14 * g - 0.283 * b),
    grey + cos * (b - grey) + sin * (-0.787 * r + 0.715 * g + 0.072 * b),
  ]);
}

const patternColors = [
  ...pattern.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi),
].map(([, hex]) => fromHex(hex));

const rule = (selector: string) =>
  styles.split(`\n${selector} {`)[1].split("}")[0];
const pageColor = (selector: string) =>
  fromHex(rule(selector).match(/background-color: #(\w+)/)![1]);

/** Every color of the page's backdrop, as index.css has it drawn. */
export function backdrop(theme: Theme): Color[] {
  if (theme === "light") {
    const page = pageColor("body");
    const cover = Number(rule("body").match(/rgb\([\d ]+\/ (\d+)%\)/)![1]);
    return patternColors.map((color) => over(page, cover / 100, color));
  }

  const page = pageColor(".dark body");
  const [, invert, hue, brightness, opacity] = rule(".dark body::before")
    .match(
      /filter: invert\((.+?)\) hue-rotate\((.+?)deg\) brightness\((.+?)\) opacity\((.+?)\);/,
    )!
    .map(Number);
  return patternColors.map((color) => {
    const inverted = color.map((c) => invert * (1 - c) + (1 - invert) * c);
    const recolored = rotateHue(inverted, hue).map((c) => c * brightness);
    return over(clamp(recolored), opacity, page);
  });
}
