import { render, screen } from "@testing-library/react";
import App from "../App";
import {
  backdrop,
  backgroundOver,
  hoverTextColor,
  lowestContrast,
  textColor,
  type Color,
  type Theme,
} from "../test/contrast";

beforeEach(() => {
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => (key === "bot-garden-token" ? "key" : null),
    setItem: vi.fn(),
    removeItem: vi.fn(),
  });
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function expectReadable(theme: Theme, behind: Color[]) {
  render(<App />);
  const link = screen.getByRole("button", { name: "Disconnect" });
  const header = backgroundOver(link.closest("header")!, theme, behind);

  expect(
    lowestContrast(textColor(link, theme), header),
    "at rest",
  ).toBeGreaterThanOrEqual(4.5);
  expect(
    lowestContrast(hoverTextColor(link, theme), header),
    "hovered",
  ).toBeGreaterThanOrEqual(4.5);
}

describe("Disconnect link", () => {
  // @spec CONN-KEY-009
  it.each<Theme>(["light", "dark"])("is readable in the %s header", (theme) => {
    expectReadable(theme, backdrop(theme));
  });

  // Black is the hardest color for dark text on a pale header.
  // @spec CONN-KEY-010
  it("is readable in light mode whatever scrolls beneath the header", () => {
    expectReadable("light", [[0, 0, 0]]);
  });
});
