import { fireEvent, render, screen } from "@testing-library/react";
import App from "../App";
import { fakeEvents, settle, type FakeStream } from "../test/fakeEvents";

// Drives the whole page with the events botsignal sends.

let streams: FakeStream[];
let other: typeof fetch;

const session = (session_id: string, overrides = {}) => ({
  session_id,
  transcript_path: null,
  cwd: `/work/${session_id}`,
  permission_mode: "plan",
  tmux_pane: null,
  terminal_app: null,
  current_state: "active",
  last_updated: "2026-03-21T19:42:39Z",
  ...overrides,
});

const send = (event: string, data: object) =>
  settle(() => streams[0].send(event, data));

const cards = () => screen.getAllByTestId("session-tile");
const order = () =>
  cards().map((c) => c.querySelector("[title]")?.getAttribute("title"));
const color = (cwd: string) => {
  const tile = cards().find((c) => c.querySelector(`[title="${cwd}"]`))!;
  return (tile.firstChild as HTMLElement).style.backgroundColor;
};

function storeKey(theme: "light" | "dark") {
  const store: Record<string, string> = {
    "bot-garden-token": "key",
    "bot-garden-theme": theme,
  };
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  });
}

async function open(theme: "light" | "dark", claudes: object[]) {
  storeKey(theme);
  render(<App />);
  await settle(() => streams[0].answer());
  await send("snapshot", { claudes });
}

beforeEach(() => {
  document.documentElement.classList.remove("dark");
  other = () => new Promise(() => {});
  const botsignal = fakeEvents((...request) => other(...request));
  streams = botsignal.streams;
  vi.stubGlobal("fetch", botsignal.fetch);
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("live sessions", () => {
  // @spec THEME-PAGE-001
  it("changes every card's theme after cards have come and gone", async () => {
    await open("dark", [session("a")]);
    await send("session_added", { session: session("b") });
    await send("session_added", { session: session("c") });
    await send("session_removed", { session_id: "a" });
    const dark = color("/work/b");

    fireEvent.click(screen.getByTestId("theme-toggle"));

    expect(color("/work/b")).not.toBe(dark);
    expect(color("/work/c")).toBe(color("/work/b"));
    expect(document.documentElement).not.toHaveClass("dark");
  });

  // @spec GRID-ORDER-006
  it("moves a card as soon as its session changes", async () => {
    await open("light", [
      session("a", { current_state: "active" }),
      session("b", { current_state: "idle" }),
    ]);
    expect(order()).toEqual(["/work/a", "/work/b"]);

    await send("session_updated", {
      session: session("b", { current_state: "waiting_for_user" }),
    });
    expect(order()).toEqual(["/work/b", "/work/a"]);

    await send("session_updated", {
      session: session("a", { current_state: "waiting_for_permission" }),
    });
    await send("session_updated", { session: session("b") });
    expect(order()).toEqual(["/work/a", "/work/b"]);
  });

  // @spec GRID-ORDER-005, CARD-ID-003, CARD-STATE-007, CARD-MODE-003, CARD-AGE-004
  it("shows a session that arrives with nothing but its ID", async () => {
    await open("light", [
      session("bare", {
        cwd: null,
        permission_mode: null,
        current_state: null,
        last_updated: null,
      }),
      session("full"),
    ]);

    expect(cards()).toHaveLength(2);
    expect(cards()[1]).toHaveTextContent("Unknown folder");
    expect(cards()[1]).toHaveTextContent("Unknown");
    expect(screen.getAllByTestId("permission-mode")).toHaveLength(1);
    expect(screen.getAllByTestId("session-timestamp")).toHaveLength(1);
  });

  // @spec TRANSCRIPT-PICK-001
  it("updates the preview when botsignal sends new transcript entries", async () => {
    const words = (content: string) => [
      { type: "assistant", message: { content } },
    ];
    await open("light", [session("a", { last_lines: words("Starting") })]);

    await send("session_updated", {
      session: session("a", { last_lines: words("All done") }),
    });

    expect(screen.getByTestId("transcript-preview")).toHaveTextContent(
      "All done",
    );
  });

  // Pins the grid's reliance on the connection status.
  // @spec GRID-EMPTY-002
  it("says there are no sessions only once botsignal has connected", async () => {
    storeKey("light");
    render(<App />);
    expect(screen.getByText(/waiting for botsignal/i)).toBeInTheDocument();

    await settle(() => streams[0].answer());
    expect(screen.getByText(/no active sessions/i)).toBeInTheDocument();
    expect(screen.queryByText(/waiting for botsignal/i)).toBeNull();
  });

  // Pins the card's reliance on failed requests being reported to the caller.
  // @spec CARD-NAV-004
  it.each([
    ["refuses", () => Promise.resolve(new Response("{}", { status: 422 }))],
    ["does not answer", () => Promise.reject(new TypeError("no answer"))],
  ])("says on the card when botsignal %s", async (_, navigate) => {
    other = navigate;
    await open("light", [session("a", { tmux_pane: "%5" })]);

    fireEvent.click(screen.getByTestId("navigate-button"));

    expect(await screen.findByText("Couldn't navigate")).toBeInTheDocument();
  });
});
