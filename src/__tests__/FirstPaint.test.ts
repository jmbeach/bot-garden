import { renderHook } from "@testing-library/react";
import html from "../../index.html?raw";
import { useTheme } from "../hooks/useTheme";

const page = new DOMParser().parseFromString(html, "text/html");
const root = document.documentElement;
const KEY = "bot-garden-theme";
const OLD_KEY = "claude-garden-theme";

function stubBrowser(store: Record<string, string>, system: string) {
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  });
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === `(prefers-color-scheme: ${system})`,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

function runHeadScript() {
  const script = page.head.querySelector("script:not([type]):not([src])");
  new Function(script?.textContent ?? "")();
}

afterEach(() => {
  vi.unstubAllGlobals();
  root.classList.remove("dark");
});

describe("first paint", () => {
  // @spec THEME-PAGE-002
  it.each([
    { stored: "dark", system: "light", expected: "dark" },
    { stored: "light", system: "dark", expected: "light" },
    { stored: null, system: "dark", expected: "dark" },
    { stored: null, system: "light", expected: "light" },
    { stored: "nonsense", system: "dark", expected: "dark" },
  ])(
    "uses $expected when $stored is saved and the system is $system",
    ({ stored, system, expected }) => {
      stubBrowser(stored === null ? {} : { [KEY]: stored }, system);

      runHeadScript();
      expect(root.classList.contains("dark")).toBe(expected === "dark");

      // The app must agree, or the page would change theme as it starts.
      const { result } = renderHook(() => useTheme());
      expect(result.current.theme).toBe(expected);
    },
  );

  // The script and the app each run on their own here, so that both are held to
  // the same result.
  // @spec THEME-PICK-005, THEME-PICK-006, THEME-PAGE-002
  it.each<{
    saved: Record<string, string>;
    system: string;
    expected: string;
  }>([
    { saved: { [OLD_KEY]: "dark" }, system: "light", expected: "dark" },
    { saved: { [OLD_KEY]: "light" }, system: "dark", expected: "light" },
    {
      saved: { [KEY]: "light", [OLD_KEY]: "dark" },
      system: "dark",
      expected: "light",
    },
    {
      saved: { [KEY]: "dark", [OLD_KEY]: "light" },
      system: "light",
      expected: "dark",
    },
  ])(
    "uses $expected and drops the old name when $saved is saved",
    ({ saved, system, expected }) => {
      const forScript = { ...saved };
      stubBrowser(forScript, system);
      runHeadScript();
      expect(root.classList.contains("dark")).toBe(expected === "dark");
      expect(forScript).toEqual({ [KEY]: expected });

      const forApp = { ...saved };
      stubBrowser(forApp, system);
      const { result } = renderHook(() => useTheme());
      expect(result.current.theme).toBe(expected);
      expect(forApp).toEqual({ [KEY]: expected });
    },
  );

  // @spec THEME-PAGE-002
  it("loads the page's styles without waiting for the app", () => {
    expect(
      page.head.querySelector('link[rel="stylesheet"][href="/src/index.css"]'),
    ).not.toBeNull();
  });
});
