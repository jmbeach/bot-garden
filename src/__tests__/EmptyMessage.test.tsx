/// <reference types="node" />
import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import SessionGrid from "../components/SessionGrid";

const styles = readFileSync("src/index.css", "utf8");
const palette = readFileSync("node_modules/tailwindcss/theme.css", "utf8");
const pattern = readFileSync("public/floral-pattern.svg", "utf8");

type Color = number[];

const fromHex = (hex: string): Color => {
  const full = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
};

/** Relative luminance of linear red, green, and blue, as WCAG defines it. */
const luminance = ([r, g, b]: Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

const toLinear = (color: Color) =>
  color.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));

/** Luminance of a Tailwind color, which its palette gives in OKLCH. */
function tailwindLuminance(name: string): number {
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
  return luminance([
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ]);
}

/** Every color of the pattern, as it looks through the page color over it. */
function lightBackdrop(): Color[] {
  const body = styles.match(/\nbody \{([^}]*)\}/)![1];
  const page = fromHex(body.match(/background-color: #(\w+)/)![1]);
  const cover = Number(body.match(/rgb\([\d ]+\/ (\d+)%\)/)?.[1] ?? 0) / 100;
  const colors = [...pattern.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)];
  return colors.map(([, hex]) =>
    fromHex(hex).map((c, i) => page[i] * cover + c * (1 - cover)),
  );
}

describe("empty-list message", () => {
  // @spec GRID-EMPTY-003
  it.each([{ connected: true }, { connected: false }])(
    "is readable over every color of the light backdrop when connected is $connected",
    ({ connected }) => {
      render(<SessionGrid connected={connected} sessions={[]} />);
      const lines = screen.getByTestId("session-grid").querySelectorAll("p");
      expect(lines).toHaveLength(2);

      const darkest = Math.min(
        ...lightBackdrop().map((color) => luminance(toLinear(color))),
      );
      for (const line of lines) {
        const name = line.className.match(/(?:^|\s)text-(\w+-\d+)/)![1];
        const contrast = (darkest + 0.05) / (tailwindLuminance(name) + 0.05);
        expect(contrast, name).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
