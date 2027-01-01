import { act, renderHook } from "@testing-library/react";
import { fakeEvents, settle } from "../../test/fakeEvents";
import type { Session } from "../../types";
import { useBotsignal } from "../useBotsignal";

let streams: ReturnType<typeof fakeEvents>["streams"];
const last = () => streams.at(-1)!;

beforeEach(() => {
  const botsignal = fakeEvents();
  streams = botsignal.streams;
  vi.stubGlobal("fetch", botsignal.fetch);
  vi.useFakeTimers();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const wait = (ms: number) =>
  act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

// Omits last_updated by default, as the server may.
const makeSession = (session_id: string, overrides: object = {}) => ({
  session_id,
  transcript_path: "/tmp/transcript.json",
  cwd: "/home/user/project",
  permission_mode: "default",
  tmux_pane: null,
  terminal_app: "iTerm2",
  current_state: "active",
  ...overrides,
});

const start = () => {
  const onKeyRejected = vi.fn();
  const hook = renderHook(
    ({ token }) => useBotsignal({ token, onKeyRejected }),
    { initialProps: { token: "tok" } },
  );
  return { ...hook, onKeyRejected };
};

/** Connects and receives a snapshot of these sessions. */
const connect = async (...claudes: object[]) => {
  const hook = start();
  await settle(() => {
    last().answer();
    last().send("snapshot", { claudes });
  });
  return hook;
};

type Hook = ReturnType<typeof start>;
const ids = ({ result }: Hook) =>
  result.current.sessions.map((s: Session) => s.session_id);

const SILENCE = 45_000;

describe("useBotsignal connecting", () => {
  // @spec CONN-STREAM-001, CONN-STREAM-012
  it("requests the event stream with the key in a header only", () => {
    start();

    expect(streams).toHaveLength(1);
    expect(last().url).toBe("http://127.0.0.1:3456/events");
    expect(last().headers.get("Authorization")).toBe("Bearer tok");
  });

  // @spec CONN-STREAM-002
  it("requests nothing without a key", () => {
    renderHook(() => useBotsignal({ token: "" }));

    expect(streams).toHaveLength(0);
  });

  // @spec CONN-STATUS-001, CONN-STATUS-002
  it("is connecting until botsignal accepts the stream, then connected", async () => {
    const { result } = start();
    expect(result.current.status).toBe("connecting");

    await settle(() => last().answer());

    expect(result.current.status).toBe("connected");
  });
});

describe("useBotsignal keeping the list", () => {
  // @spec CONN-LIST-001
  it("replaces the whole list with each snapshot, also partway through", async () => {
    const hook = await connect(makeSession("a"), makeSession("b"));
    expect(ids(hook)).toEqual(["a", "b"]);

    await settle(() =>
      last().send("session_added", { session: makeSession("c") }),
    );
    await settle(() =>
      last().send("snapshot", { claudes: [makeSession("d")] }),
    );

    expect(ids(hook)).toEqual(["d"]);
    expect(streams).toHaveLength(1);
  });

  // @spec CONN-LIST-002, CONN-LIST-005
  it.each(["session_added", "session_updated"])(
    "adds an unknown session on %s",
    async (event) => {
      const hook = await connect(makeSession("a"));

      await settle(() => last().send(event, { session: makeSession("b") }));

      expect(ids(hook)).toEqual(["a", "b"]);
    },
  );

  // @spec CONN-LIST-003, CONN-LIST-004
  it.each(["session_added", "session_updated"])(
    "replaces the whole of a known session on %s",
    async (event) => {
      const hook = await connect(
        makeSession("other"),
        makeSession("a", { cwd: "/old", branch: "gone" }),
      );
      const session = makeSession("a", {
        cwd: "/new",
        current_state: "idle",
        last_lines: [{ type: "assistant", message: { content: "Done" } }],
      });

      await settle(() => last().send(event, { session }));

      expect(hook.result.current.sessions).toHaveLength(2);
      expect(
        hook.result.current.sessions.find((s) => s.session_id === "a"),
      ).toEqual({ ...session, last_updated: undefined });
    },
  );

  // @spec CONN-LIST-008
  it("removes a session", async () => {
    const hook = await connect(makeSession("a"), makeSession("b"));

    await settle(() => last().send("session_removed", { session_id: "a" }));

    expect(ids(hook)).toEqual(["b"]);
  });

  // @spec CONN-DATA-001, CONN-DATA-002
  it("uses botsignal's times, not the browser's", async () => {
    const time = "2026-03-21T19:42:39.501137746+00:00";
    const hook = await connect(makeSession("a", { last_updated: time }));
    for (const [event, id] of [
      ["session_added", "b"],
      ["session_updated", "c"],
    ])
      await settle(() =>
        last().send(event, {
          session: makeSession(id, { last_updated: time }),
        }),
      );

    expect(hook.result.current.sessions.map((s) => s.last_updated)).toEqual(
      Array(3).fill(Date.parse(time)),
    );
  });

  // @spec CONN-DATA-004
  it.each([undefined, null, "not a time"])(
    "leaves a last-updated time of %s absent",
    async (last_updated) => {
      const hook = await connect(makeSession("a", { last_updated }));
      await settle(() =>
        last().send("session_added", {
          session: makeSession("b", { last_updated }),
        }),
      );

      expect(hook.result.current.sessions.map((s) => s.last_updated)).toEqual([
        undefined,
        undefined,
      ]);
    },
  );

  // @spec CONN-LIST-009
  it.each([
    ["an unknown name", 'event: something_new\ndata: {"session_id":"a"}\n\n'],
    ["no name", 'data: {"session_id":"a"}\n\n'],
    ["broken JSON", "event: snapshot\ndata: {oops\n\n"],
    ["a null payload", "event: session_removed\ndata: null\n\n"],
    ["a payload that is not an object", "event: snapshot\ndata: 42\n\n"],
    ["a snapshot without sessions", "event: snapshot\ndata: {}\n\n"],
    ["no session", "event: session_added\ndata: {}\n\n"],
    ["a null session", 'event: session_updated\ndata: {"session":null}\n\n'],
    [
      "a session without an ID",
      'event: session_added\ndata: {"session":{}}\n\n',
    ],
    ["no session ID", "event: session_removed\ndata: {}\n\n"],
  ])("skips an event with %s and reads on", async (_, text) => {
    const hook = await connect(makeSession("a"));

    await settle(() => last().chunk(text));
    expect(ids(hook)).toEqual(["a"]);

    await settle(() =>
      last().send("session_added", { session: makeSession("b") }),
    );
    expect(ids(hook)).toEqual(["a", "b"]);
    expect(hook.result.current.status).toBe("connected");
    expect(streams).toHaveLength(1);
  });

  // @spec CONN-LIST-012
  it("keeps the other sessions when one in a snapshot has no ID", async () => {
    const nameless = { ...makeSession("x"), session_id: undefined };
    const hook = await connect(
      makeSession("a"),
      nameless,
      null!,
      makeSession("b"),
    );

    expect(ids(hook)).toEqual(["a", "b"]);
  });

  // @spec CONN-LIST-010
  it("keeps the last known list until the next snapshot arrives", async () => {
    const hook = await connect(makeSession("a"));

    await settle(() => last().end());
    expect(ids(hook)).toEqual(["a"]);
    await wait(1000);
    await settle(() => last().answer());
    expect(ids(hook)).toEqual(["a"]);

    await settle(() =>
      last().send("snapshot", { claudes: [makeSession("b")] }),
    );
    expect(ids(hook)).toEqual(["b"]);
  });
});

describe("useBotsignal reading the stream", () => {
  const added = (id: string, overrides = {}) =>
    `event: session_added\ndata: ${JSON.stringify({ session: makeSession(id, overrides) })}\n\n`;

  // @spec CONN-READ-001, CONN-READ-003
  it.each([
    ["\\n", "\n"],
    ["\\r\\n", "\r\n"],
  ])("reads events that arrive one byte at a time, with %s", async (_, eol) => {
    const hook = await connect();
    const text = added("a", { cwd: "/café/🌱" }).replaceAll("\n", eol);
    const bytes = new TextEncoder().encode(text);

    await settle(() =>
      bytes.slice(0, -3).forEach((b) => last().chunk(Uint8Array.of(b))),
    );
    expect(ids(hook)).toEqual([]);

    await settle(() =>
      bytes.slice(-3).forEach((b) => last().chunk(Uint8Array.of(b))),
    );
    expect(ids(hook)).toEqual(["a"]);
    expect(hook.result.current.sessions[0].cwd).toBe("/café/🌱");
  });

  // @spec CONN-READ-002
  it("applies every event in a chunk, in order", async () => {
    const hook = await connect();

    await settle(() =>
      last().chunk(
        added("a") +
          added("b") +
          'event: session_removed\ndata: {"session_id":"a"}\n\n' +
          added("b", { cwd: "/last" }),
      ),
    );

    expect(ids(hook)).toEqual(["b"]);
    expect(hook.result.current.sessions[0].cwd).toBe("/last");
  });

  // @spec CONN-READ-004
  it("ignores comments", async () => {
    const hook = await connect(makeSession("a"));
    const before = hook.result.current;

    await settle(() => last().chunk(":\n\n: still here\n\n"));

    expect(hook.result.current).toEqual(before);
  });

  // @spec CONN-READ-005
  it("drops an event that the stream ends in the middle of", async () => {
    const hook = await connect(makeSession("a"));

    await settle(() => {
      last().chunk(added("b").slice(0, -1));
      last().end();
    });

    expect(ids(hook)).toEqual(["a"]);
  });
});

describe("useBotsignal retrying", () => {
  const failAndWait = async (ms: number) => {
    await settle(() => last().fail());
    await wait(ms);
  };

  // @spec CONN-STREAM-003, CONN-STATUS-003
  it.each(["end", "fail"] as const)(
    "reconnects after a second when the stream stops with %s",
    async (how) => {
      const { result } = await connect();

      await settle(() => last()[how]());
      expect(result.current.status).toBe("reconnecting");
      await wait(999);
      expect(streams).toHaveLength(1);
      await wait(1);
      expect(streams).toHaveLength(2);
      expect(result.current.status).toBe("reconnecting");

      await settle(() => last().answer());
      expect(result.current.status).toBe("connected");
    },
  );

  // @spec CONN-STREAM-010
  it.each<[string, () => void]>([
    ["a 204", () => last().answer(204)],
    ["a 403", () => last().answer(403)],
    ["the 404 of an older botsignal", () => last().answer(404)],
    ["a 500", () => last().answer(500)],
    ["a network failure", () => last().fail()],
  ])("keeps the key and retries after %s", async (_, respond) => {
    const { result, onKeyRejected } = start();

    await settle(respond);
    expect(result.current.status).toBe("reconnecting");
    await wait(1000);
    await settle(respond);
    await wait(2000);

    expect(streams).toHaveLength(3);
    expect(onKeyRejected).not.toHaveBeenCalled();
  });

  // @spec CONN-STREAM-004, CONN-STREAM-005
  it("doubles the wait, up to thirty seconds", async () => {
    start();
    for (const delay of [1, 2, 4, 8, 16, 30, 30]) {
      const count = streams.length;
      await failAndWait(delay * 1000 - 1);
      expect(streams).toHaveLength(count);
      await wait(1);
      expect(streams).toHaveLength(count + 1);
    }
  });

  // @spec CONN-STREAM-006
  it("goes back to a one second wait once a stream is accepted", async () => {
    start();
    for (const ms of [1000, 2000, 4000]) await failAndWait(ms);
    await settle(() => last().answer());

    await failAndWait(1000);

    expect(streams).toHaveLength(5);
  });

  // @spec CONN-STREAM-004
  it("starts again at one second with a new key", async () => {
    const { rerender } = start();
    for (const ms of [1000, 2000, 4000]) await failAndWait(ms);
    rerender({ token: "new" });
    const count = streams.length;

    await failAndWait(1000);

    expect(streams).toHaveLength(count + 1);
  });

  // @spec CONN-KEY-005, CONN-STREAM-013
  it("reports a 401 once and stops retrying", async () => {
    const { onKeyRejected } = start();

    await settle(() => last().answer(401));
    await wait(120_000);

    expect(onKeyRejected).toHaveBeenCalledOnce();
    expect(streams).toHaveLength(1);
  });

  // @spec CONN-KEY-005, CONN-STREAM-013
  it("reports a 401 that comes while reconnecting", async () => {
    const { onKeyRejected } = await connect();
    await failAndWait(1000);

    await settle(() => last().answer(401));
    await wait(120_000);

    expect(onKeyRejected).toHaveBeenCalledOnce();
    expect(streams).toHaveLength(2);
  });
});

describe("useBotsignal noticing silence", () => {
  // @spec CONN-STREAM-014
  it("gives up on a silent stream and retries once", async () => {
    const { result } = await connect(makeSession("a"));
    const silent = last();

    await wait(SILENCE - 1);
    expect(result.current.status).toBe("connected");
    await wait(1);
    expect(result.current.status).toBe("reconnecting");
    expect(silent.signal?.aborted).toBe(true);
    await wait(1000);

    expect(streams).toHaveLength(2);
  });

  // Half an event counts as much as a whole one.
  // @spec CONN-STREAM-014
  it.each([":\n\n", "event: sess"])(
    "starts counting again when %j arrives",
    async (text) => {
      const { result } = await connect();
      for (let i = 0; i < 3; i++) {
        await wait(SILENCE - 1);
        await settle(() => last().chunk(text));
      }

      await wait(SILENCE - 1);
      expect(result.current.status).toBe("connected");
      await wait(1);
      expect(result.current.status).toBe("reconnecting");
    },
  );

  // @spec CONN-STREAM-015
  it("gives up on a request that is not answered", async () => {
    const { result } = start();

    await wait(SILENCE - 1);
    expect(result.current.status).toBe("connecting");
    await wait(1);
    expect(result.current.status).toBe("reconnecting");
    expect(last().signal?.aborted).toBe(true);
    await wait(1000);

    expect(streams).toHaveLength(2);
  });
});

describe("useBotsignal ending a connection", () => {
  const endings: [string, (h: Hook) => void, number][] = [
    ["removed", (h) => h.rerender({ token: "" }), 1],
    ["changed", (h) => h.rerender({ token: "new" }), 2],
    ["dropped by leaving the page", (h) => h.unmount(), 1],
  ];

  // @spec CONN-STREAM-007
  it.each(endings)("cancels the stream after the key is %s", async (_, end) => {
    const hook = await connect();
    const [stream] = streams;
    expect(stream.signal?.aborted).toBe(false);

    end(hook);

    expect(stream.signal?.aborted).toBe(true);
  });

  // @spec CONN-STREAM-007, CONN-STREAM-008
  it.each(endings)(
    "cancels an unanswered request without a retry after the key is %s",
    async (_, end, requests) => {
      const hook = start();
      const [request] = streams;

      end(hook);
      const before = hook.result.current;
      expect(request.signal?.aborted).toBe(true);
      await wait(SILENCE - 1);

      expect(hook.result.current).toEqual(before);
      expect(streams).toHaveLength(requests);
    },
  );

  // @spec CONN-STREAM-008
  it.each(endings)(
    "ignores what an old stream still delivers after the key is %s",
    async (_, end, requests) => {
      const hook = await connect();
      const [old] = streams;
      old.ignoresCancel = true;
      end(hook);
      const before = hook.result.current;

      await settle(() => {
        old.send("snapshot", { claudes: [makeSession("ghost")] });
        old.fail();
      });
      await wait(SILENCE - 1);

      expect(hook.result.current).toEqual(before);
      expect(streams).toHaveLength(requests);
    },
  );

  // @spec CONN-STREAM-008
  it.each([200, 401, 500])(
    "ignores a late %i about a key that has since changed",
    async (status) => {
      const hook = start();
      const [old] = streams;
      old.ignoresCancel = true;
      hook.rerender({ token: "new" });

      await settle(() => old.answer(status));
      await wait(SILENCE - 1);

      expect(hook.result.current.status).toBe("connecting");
      expect(hook.onKeyRejected).not.toHaveBeenCalled();
      expect(streams).toHaveLength(2);
    },
  );

  // @spec CONN-STREAM-011
  it.each(endings)(
    "cancels a scheduled retry after the key is %s",
    async (_, end, requests) => {
      const hook = await connect();
      await settle(() => last().fail());
      end(hook);

      await wait(SILENCE - 1);

      expect(streams).toHaveLength(requests);
    },
  );

  // @spec CONN-LIST-011, CONN-STATUS-001
  it.each(["", "new"])(
    'empties the list and starts over when the key becomes "%s"',
    async (token) => {
      const hook = await connect(makeSession("a"));

      hook.rerender({ token });

      expect(hook.result.current).toEqual({
        sessions: [],
        status: "connecting",
      });
    },
  );

  // @spec CONN-STREAM-007, CONN-LIST-011
  it.each([{ host: "localhost" }, { port: 4000 }])(
    "starts over at the new address when given %o",
    async (address) => {
      const { result, rerender } = renderHook(
        (at: { host?: string; port?: number }) =>
          useBotsignal({ token: "tok", ...at }),
        { initialProps: {} },
      );
      await settle(() => {
        last().answer();
        last().send("snapshot", { claudes: [makeSession("a")] });
      });
      const [old] = streams;

      rerender(address);

      expect(old.signal?.aborted).toBe(true);
      expect(result.current).toEqual({ sessions: [], status: "connecting" });
      const { host = "127.0.0.1", port = 3456 } = { ...address } as {
        host?: string;
        port?: number;
      };
      expect(last().url).toBe(`http://${host}:${port}/events`);
    },
  );
});
