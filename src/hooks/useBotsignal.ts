import { useState, useEffect, useEffectEvent } from "react";
import { readEventStream } from "../api/eventStream";
import type {
  ConnectionStatus,
  EventPayload,
  Session,
  SessionPayload,
} from "../types";

interface UseBotsignalOptions {
  token: string;
  host?: string;
  port?: number;
  /** Called when botsignal says the token is wrong. Retrying has stopped. */
  onKeyRejected?: () => void;
}

interface UseBotsignalResult {
  sessions: Session[];
  status: ConnectionStatus;
}

// @spec CONN-DATA-001, CONN-DATA-002, CONN-DATA-004
function toSession(payload: SessionPayload): Session {
  const time = Date.parse(payload.last_updated ?? "");
  return { ...payload, last_updated: Number.isNaN(time) ? undefined : time };
}

const isSession = (value: unknown): value is SessionPayload =>
  typeof (value as SessionPayload | null)?.session_id === "string";

/** What an event does to the list, or undefined if the event is unusable. */
// @spec CONN-LIST-001, CONN-LIST-002, CONN-LIST-003, CONN-LIST-004, CONN-LIST-005
// @spec CONN-LIST-008, CONN-LIST-009, CONN-LIST-012
function readChange(
  name: string | undefined,
  data: string,
): ((held: Session[]) => Session[]) | undefined {
  let payload: EventPayload | null;
  try {
    payload = JSON.parse(data);
  } catch {
    return;
  }
  // Valid JSON can still be null.
  const { claudes, session, session_id } = payload ?? {};
  switch (name) {
    case "snapshot": {
      if (!Array.isArray(claudes)) return;
      const sessions = claudes.filter(isSession).map(toSession);
      return () => sessions;
    }
    case "session_added":
    case "session_updated": {
      if (!isSession(session)) return;
      const changed = toSession(session);
      return (held) => [
        ...held.filter((s) => s.session_id !== changed.session_id),
        changed,
      ];
    }
    case "session_removed":
      if (typeof session_id !== "string") return;
      return (held) => held.filter((s) => s.session_id !== session_id);
  }
}

// @spec CONN-STREAM-002, CONN-STREAM-003, CONN-STREAM-004, CONN-STREAM-005, CONN-STREAM-006
// @spec CONN-STREAM-007, CONN-STREAM-008, CONN-STREAM-010, CONN-STREAM-011, CONN-STREAM-013
// @spec CONN-KEY-005, CONN-STATUS-001, CONN-STATUS-002, CONN-STATUS-003, CONN-LIST-010, CONN-LIST-011
export function useBotsignal({
  token,
  host = "127.0.0.1",
  port = 3456,
  onKeyRejected,
}: UseBotsignalOptions): UseBotsignalResult {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const reportRejectedKey = useEffectEvent(() => onKeyRejected?.());

  useEffect(() => {
    if (!token) return;

    const stopped = new AbortController();
    let retry: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;

    async function connect() {
      const { keyRejected } = await readEventStream(
        `http://${host}:${port}`,
        token,
        stopped.signal,
        {
          onOpen: () => {
            failures = 0;
            setStatus("connected");
          },
          onEvent: (name, data) => {
            const change = readChange(name, data);
            if (change) setSessions(change);
          },
        },
      );
      if (stopped.signal.aborted) return;
      if (keyRejected) {
        reportRejectedKey();
        return;
      }
      setStatus("reconnecting");
      retry = setTimeout(connect, Math.min(1000 * 2 ** failures, 30000));
      failures += 1;
    }

    connect();

    return () => {
      stopped.abort();
      clearTimeout(retry);
      setSessions([]);
      setStatus("connecting");
    };
  }, [token, host, port]);

  return { sessions, status };
}
