import { fireEvent, render, screen } from "@testing-library/react";
import App from "../App";
import { fakeEvents, settle, type FakeStream } from "../test/fakeEvents";

const KEY = "bot-garden-token";
const OLD_KEY = "claude-garden-token";

let streams: FakeStream[];
let store: Record<string, string>;

beforeEach(() => {
  store = { [KEY]: "key" };
  const botsignal = fakeEvents();
  streams = botsignal.streams;
  vi.stubGlobal("fetch", botsignal.fetch);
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
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const rejectKey = () => settle(() => streams.at(-1)!.answer(401));
const keysSent = () => streams.map((s) => s.headers.get("Authorization"));

describe("API key", () => {
  // @spec CONN-STATUS-001
  it("shows connecting until the first connection opens", () => {
    render(<App />);
    expect(screen.getByTestId("connection-status")).toHaveTextContent(
      /^Connecting/,
    );
  });

  // @spec CONN-KEY-004
  it("forgets the key and shows the form on Disconnect", async () => {
    render(<App />);
    await settle(() => streams[0].answer());

    fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));

    expect(store).not.toHaveProperty(KEY);
    expect(screen.getByLabelText("Token")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  // @spec CONN-KEY-005
  it("forgets a rejected key and says so on the form", async () => {
    render(<App />);
    await rejectKey();

    expect(store).not.toHaveProperty(KEY);
    expect(screen.getByLabelText("Token")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/key was rejected/i);
  });

  // @spec CONN-KEY-002, CONN-KEY-004
  it("connects with the next key, and drops the message on Disconnect", async () => {
    render(<App />);
    await rejectKey();

    fireEvent.change(screen.getByLabelText("Token"), {
      target: { value: "better" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Connect" }));
    expect(store[KEY]).toBe("better");
    expect(keysSent()).toEqual(["Bearer key", "Bearer better"]);

    fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  // @spec CONN-KEY-006
  it("moves a key saved under the old name and connects with it", () => {
    store = { [OLD_KEY]: "old" };
    render(<App />);

    expect(store).toEqual({ [KEY]: "old" });
    expect(keysSent()).toEqual(["Bearer old"]);
  });

  // @spec CONN-KEY-007
  it("prefers a key saved under the current name and removes the old one", () => {
    store = { [KEY]: "new", [OLD_KEY]: "old" };
    render(<App />);

    expect(store).toEqual({ [KEY]: "new" });
    expect(keysSent()).toEqual(["Bearer new"]);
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
    { how: "a rejected key", forget: rejectKey },
  ])("leaves no key under either name after $how", async ({ forget }) => {
    render(<App />);
    store[OLD_KEY] = "old";

    await forget();

    expect(store).toEqual({});
    expect(screen.getByLabelText("Token")).toBeInTheDocument();
  });
});
