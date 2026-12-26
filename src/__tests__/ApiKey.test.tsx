import { act, fireEvent, render, screen } from "@testing-library/react";
import App from "../App";

const KEY = "bot-garden-token";
const OLD_KEY = "claude-garden-token";

let sockets: FakeSocket[];
let urls: string[];
let store: Record<string, string>;
class FakeSocket {
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  close = vi.fn();
  constructor(url: string) {
    urls.push(url);
    sockets.push(this);
  }
}

beforeEach(() => {
  sockets = [];
  urls = [];
  store = { [KEY]: "key" };
  vi.stubGlobal("WebSocket", FakeSocket);
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  });
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 401 })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const failToOpen = () => act(async () => sockets.at(-1)?.onclose?.());

describe("API key", () => {
  // @spec CONN-STATUS-001
  it("shows connecting until the first connection opens", () => {
    render(<App />);
    expect(screen.getByTestId("connection-status")).toHaveTextContent(
      /^Connecting/,
    );
  });

  // @spec CONN-KEY-004
  it("forgets the key and shows the form on Disconnect", () => {
    render(<App />);
    act(() => sockets[0].onopen?.());

    fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));

    expect(store).not.toHaveProperty(KEY);
    expect(screen.getByLabelText("Token")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  // @spec CONN-KEY-005
  it("forgets a rejected key and says so on the form", async () => {
    render(<App />);
    await failToOpen();

    expect(store).not.toHaveProperty(KEY);
    expect(screen.getByLabelText("Token")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/key was rejected/i);
  });

  // @spec CONN-KEY-002, CONN-KEY-004
  it("connects with the next key, and drops the message on Disconnect", async () => {
    render(<App />);
    await failToOpen();

    fireEvent.change(screen.getByLabelText("Token"), {
      target: { value: "better" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Connect" }));
    expect(store[KEY]).toBe("better");
    expect(sockets).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  // @spec CONN-KEY-006
  it("moves a key saved under the old name and connects with it", () => {
    store = { [OLD_KEY]: "old" };
    render(<App />);

    expect(store).toEqual({ [KEY]: "old" });
    expect(urls).toEqual([expect.stringMatching(/token=old$/)]);
  });

  // @spec CONN-KEY-007
  it("prefers a key saved under the current name and removes the old one", () => {
    store = { [KEY]: "new", [OLD_KEY]: "old" };
    render(<App />);

    expect(store).toEqual({ [KEY]: "new" });
    expect(urls).toEqual([expect.stringMatching(/token=new$/)]);
  });

  // The old entry is written again after loading, as a page still running the
  // earlier version would do.
  // @spec CONN-KEY-008
  it.each([
    {
      how: "Disconnect",
      forget: async () =>
        void fireEvent.click(
          screen.getByRole("button", { name: "Disconnect" }),
        ),
    },
    { how: "a rejected key", forget: failToOpen },
  ])("leaves no key under either name after $how", async ({ forget }) => {
    render(<App />);
    store[OLD_KEY] = "old";

    await forget();

    expect(store).toEqual({});
    expect(screen.getByLabelText("Token")).toBeInTheDocument();
  });
});
