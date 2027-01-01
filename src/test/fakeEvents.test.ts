import { fakeEvents } from "./fakeEvents";

const request = (init?: RequestInit) => {
  const { fetch, streams } = fakeEvents();
  const response = fetch("http://host/events", init);
  return { response, stream: streams[0] };
};

describe("the fake event stream", () => {
  it("records the request and answers with the given status", async () => {
    const { response, stream } = request({ headers: { Authorization: "a" } });
    stream.answer(404);

    expect(stream.url).toBe("http://host/events");
    expect(stream.headers.get("authorization")).toBe("a");
    expect((await response).status).toBe(404);
  });

  it("delivers events in botsignal's form until it ends", async () => {
    const { response, stream } = request();
    stream.answer();
    stream.send("session_removed", { session_id: "a" });
    stream.chunk(":\n\n");
    stream.end();

    expect(await (await response).text()).toBe(
      'event: session_removed\ndata: {"session_id":"a"}\n\n:\n\n',
    );
  });

  it("fails before or after the answer", async () => {
    const early = request();
    early.stream.fail();
    await expect(early.response).rejects.toThrow("network error");

    const late = request();
    late.stream.answer();
    late.stream.fail();
    await expect((await late.response).text()).rejects.toThrow();
  });

  it("stops when cancelled, unless told to ignore it", async () => {
    const cancelled = new AbortController();
    const obeys = request({ signal: cancelled.signal });
    const ignores = request({ signal: cancelled.signal });
    ignores.stream.ignoresCancel = true;
    cancelled.abort();
    ignores.stream.answer();

    await expect(obeys.response).rejects.toThrow();
    expect((await ignores.response).status).toBe(200);
  });

  it("passes other requests on", async () => {
    const { fetch, streams } = fakeEvents(async () => new Response("other"));

    expect(await (await fetch("http://host/navigate")).text()).toBe("other");
    expect(streams).toHaveLength(0);
  });
});
