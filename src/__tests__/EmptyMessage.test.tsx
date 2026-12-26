import { render, screen } from "@testing-library/react";
import SessionGrid from "../components/SessionGrid";
import {
  backdrop,
  backgroundOver,
  lowestContrast,
  textColor,
  type Theme,
} from "../test/contrast";

describe.each<{ connected: boolean }>([
  { connected: true },
  { connected: false },
])("empty-list message when connected is $connected", ({ connected }) => {
  // @spec GRID-EMPTY-003
  it.each<Theme>(["light", "dark"])(
    "is readable over every color of the %s backdrop",
    (theme) => {
      render(<SessionGrid connected={connected} sessions={[]} />);
      const lines = screen.getByTestId("session-grid").querySelectorAll("p");

      expect(lines).toHaveLength(2);
      for (const line of lines) {
        expect(
          lowestContrast(textColor(line, theme), backdrop(theme)),
          line.textContent,
        ).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  // @spec GRID-EMPTY-004
  it.each<Theme>(["light", "dark"])(
    "has an icon that stands out from its circle in %s mode",
    (theme) => {
      render(<SessionGrid connected={connected} sessions={[]} />);
      const icon = screen.getByTestId("session-grid").querySelector("svg")!;
      const circle = backgroundOver(
        icon.parentElement!,
        theme,
        backdrop(theme),
      );

      expect(
        lowestContrast(textColor(icon, theme), circle),
      ).toBeGreaterThanOrEqual(3);
    },
  );
});
