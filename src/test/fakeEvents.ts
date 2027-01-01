import { act } from "@testing-library/react";

/** One request the page made to `GET /events`, answered by the test. */
export class FakeStream {
  readonly url: string;
  readonly headers: Headers;
  readonly signal: AbortSignal | null | undefined;
  readonly answered: Promise<Response>;
  /** Set to keep delivering after the page cancels, as a race could. */
  ignoresCancel = false;
  #resolve!: (response: Response) => void;
  #reject!: (reason: unknown) => void;
  #body!: ReadableStreamDefaultController<Uint8Array>;

  constructor(url: string, init?: RequestInit) {
    this.url = url;
    this.headers = new Headers(init?.headers);
    this.signal = init?.signal;
    this.answered = new Promise((resolve, reject) => {
      this.#resolve = resolve;
      this.#reject = reject;
    });
    this.signal?.addEventListener("abort", () => {
      if (!this.ignoresCancel) this.fail();
    });
  }

  /** Answers the request. Only a 200 has a body to stream. */
  answer(status = 200) {
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => void (this.#body = controller),
    });
    this.#resolve(new Response(status === 200 ? body : null, { status }));
  }

  /** Sends one event in the form botsignal uses. */
  send(event: string, data: unknown) {
    this.chunk(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }

  /** Sends exactly these characters or bytes as one chunk. */
  chunk(part: string | Uint8Array) {
    this.#body.enqueue(
      typeof part === "string" ? new TextEncoder().encode(part) : part,
    );
  }

  /** Ends the stream cleanly, as botsignal does when it shuts down. */
  end() {
    this.#body.close();
  }

  /** Breaks the connection, before or after the answer. */
  fail() {
    const reason = new TypeError("network error");
    this.#reject(reason);
    try {
      this.#body?.error(reason);
    } catch {
      // The stream has already stopped.
    }
  }
}

/**
 * Stands in for botsignal. `fetch` records each request to `/events` in
 * `streams`, and passes any other request to `other`, which never answers
 * unless the test says otherwise.
 */
export function fakeEvents(
  other: typeof fetch = () => new Promise<Response>(() => {}),
) {
  const streams: FakeStream[] = [];
  const fetch = vi.fn<typeof globalThis.fetch>((input, init) => {
    if (!String(input).includes("/events")) return other(input, init);
    const stream = new FakeStream(String(input), init);
    streams.push(stream);
    return stream.answered;
  });
  return { fetch, streams };
}

/** Does something, then lets the page finish reacting to it. */
export const settle = (action: () => unknown = () => {}) =>
  act(async () => {
    action();
    if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(0);
    else await new Promise((resolve) => setTimeout(resolve));
  });
