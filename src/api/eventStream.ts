import { createParser } from "eventsource-parser";

/** How long nothing may arrive before the connection counts as dead. */
const SILENCE_LIMIT = 45_000;

interface EventStreamHandlers {
  /** botsignal accepted the stream. */
  onOpen: () => void;
  onEvent: (name: string | undefined, data: string) => void;
}

/**
 * Reads botsignal's event stream until it stops, for any reason. Resolves with
 * whether that was because botsignal rejected the key. After `signal` aborts,
 * no handler is called.
 */
// @spec CONN-STREAM-001, CONN-STREAM-007, CONN-STREAM-008, CONN-STREAM-012, CONN-STREAM-014, CONN-STREAM-015
// @spec CONN-READ-001, CONN-READ-002, CONN-READ-003, CONN-READ-004, CONN-READ-005
export async function readEventStream(
  baseUrl: string,
  token: string,
  signal: AbortSignal,
  { onOpen, onEvent }: EventStreamHandlers,
): Promise<{ keyRejected: boolean }> {
  const request = new AbortController();
  const cancel = () => request.abort();
  signal.addEventListener("abort", cancel);
  let silence: ReturnType<typeof setTimeout> | undefined;
  const heard = () => {
    clearTimeout(silence);
    silence = setTimeout(cancel, SILENCE_LIMIT);
  };

  try {
    heard();
    const response = await fetch(`${baseUrl}/events`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: request.signal,
    });
    if (request.signal.aborted) return { keyRejected: false };
    if (response.status !== 200 || !response.body)
      return { keyRejected: response.status === 401 };

    heard();
    onOpen();
    const parser = createParser({
      onEvent: ({ event, data }) => onEvent(event, data),
    });
    const decoder = new TextDecoder();
    const reader = response.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done || request.signal.aborted) break;
      heard();
      parser.feed(decoder.decode(value, { stream: true }));
    }
  } catch {
    // No answer, a broken connection, or a cancelled request.
  } finally {
    clearTimeout(silence);
    signal.removeEventListener("abort", cancel);
    // Releases the connection when the response was not read to its end.
    cancel();
  }
  return { keyRejected: false };
}
