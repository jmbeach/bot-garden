---
parent: high-level-design
prefix: CONN
---

# Connection

## Context and Design Philosophy

`connection` is the only part of the dashboard that talks to botsignal. It keeps one event stream open, turns the events that arrive into a list of sessions, and sends requests back. Everything else in the dashboard receives that list and trusts it.

The list is a copy of what botsignal reports. `connection` does not infer, correct, or enrich session data. When botsignal leaves a value out, it stays absent, and the component that displays it decides what to show.

## The API key

botsignal requires an API key. A form asks for it when none is saved. Submitting the form saves the key in the browser and connects, and later visits connect with the saved key straight away.

The key is saved as `bot-garden-token`. One saved under the project's earlier name is moved when the page loads, before the dashboard decides whether to show the form. Forgetting the key removes it under both names, so a copy written by a page still running an older version cannot come back on reload.

**Disconnect** forgets the saved key, closes the connection, empties the session list, and returns to the form.

The Disconnect link sits quietly in the header, but is always readable. The header is translucent and cards scroll beneath it, some with dark previews, so in light mode the link is dark enough to read whatever is behind the header.

## Connection lifecycle

```mermaid
stateDiagram-v2
    [*] --> NoKey
    NoKey --> Connecting: key submitted or found
    Connecting --> Connected: stream accepted
    Connecting --> Reconnecting: attempt fails
    Connecting --> NoKey: key rejected
    Connected --> Reconnecting: stream ends, fails, or goes silent
    Reconnecting --> Connected: stream accepted
    Reconnecting --> NoKey: key rejected
    Connecting --> NoKey: Disconnect
    Connected --> NoKey: Disconnect
    Reconnecting --> NoKey: Disconnect
```

The dashboard requests `GET http://127.0.0.1:3456/events` with the key as a bearer token, and reads the response as it arrives. It uses `fetch` because the browser's own `EventSource` cannot send the key in a header. The key never goes in a URL, since botsignal logs the URLs it rejects.

The answer to the request decides what happens next:

| Answer | Meaning | What the dashboard does |
|---|---|---|
| `200` | The stream is accepted | Shows connected and reads events |
| `401` | The key is wrong | Forgets the key, stops retrying, and returns to the form with a message saying so |
| Anything else, or no answer | botsignal is missing, faulty, or too old to have the stream | Keeps the key and retries |

Only a `401` costs the user their key, so a passing fault never does.

**Retrying.** Whenever an attempt fails or a stream stops, the dashboard retries, unless the key was rejected or the user ended the connection. A stream that ends cleanly is retried like one that breaks, because botsignal ends its streams cleanly when it shuts down. The first retry comes after one second and each later delay doubles, up to thirty seconds. An accepted stream resets the delay.

**Silence.** botsignal sends a comment whenever a stream has been quiet for a while. If nothing at all arrives for 45 seconds, long enough for three comments to have been missed, the dashboard gives up on the connection and retries. The same limit applies to waiting for the answer to the request. Without it, a daemon that hangs without closing its connections would leave the dashboard showing connected beside a list that no longer changes.

**Ending a connection.** When the user disconnects, changes the key, or leaves the page, the request is cancelled along with any scheduled retry. Nothing from that connection may then schedule a retry, change the status, or change the list, even if part of it had already arrived.

The current status is always visible: connecting, connected, or reconnecting.

## Reading the stream

botsignal names each event on its own line and puts only the payload in the data. The stream arrives in chunks that ignore those boundaries: a chunk can hold several events, or end partway through an event or even a character. Decoding and parsing therefore carry what is unfinished from one chunk to the next. An event left unfinished when the stream stops is dropped.

Comments are not events. They only show that the connection is alive.

An event is skipped when its name is unknown, its data is not valid JSON, or its payload lacks what the event needs. Reading then continues with the next event. A newer botsignal can add events without breaking the dashboard, and one bad event does not cost the connection. In a `snapshot`, a session without an ID is left out and the others are kept, so that one bad session does not hide the rest.

## Keeping the session list

| Event | Effect on the list |
|---|---|
| `snapshot` | Replaces the whole list |
| `session_added` | Adds the session, or replaces the one with the same ID |
| `session_updated` | Replaces the session with the same ID, or adds it |
| `session_removed` | Removes the session |

botsignal announces a session again when it restarts or resumes, so an ID that is already present is normal.

Every stream starts with a `snapshot`, which corrects anything missed while disconnected. Until it arrives, the previous list stays on screen. botsignal also sends a `snapshot` partway through a stream when the dashboard has fallen behind, and it replaces the list in the same way.

**Last-updated times** come from botsignal, converted from its text format to a number.

## Requests to botsignal

Requests go to `http://127.0.0.1:3456` with the key as a bearer token. Each reports only whether it succeeded: a refusal and a network failure look the same to the caller, which decides how to show it.

- **Navigate** asks botsignal to focus a session's terminal pane.

## Fake event stream for tests

`src/test/fakeEvents.ts` stands in for botsignal's event stream in any test that drives the page. `fakeEvents` supplies a `fetch` that records each request to `/events` and passes every other request to one the test chooses. The test then answers the request, sends events or raw chunks, and ends or breaks the stream. A stream stops when the page cancels it, unless the test asks it to keep delivering. `settle` does something and waits for the page to finish reacting.

## Decisions & Alternatives

| Decision | Chosen | Alternatives Considered | Rationale |
|---|---|---|---|
| Where connection logic lives | One custom React hook | A state library such as Zustand | A library is more than a single data source needs, and a hook keeps the logic isolated and testable |
| Parsing the stream | `eventsource-parser`, version 3: no dependencies, about 1.5 kB of compressed JavaScript | A small parser of our own, about forty lines; `eventsource-parser` version 4 | The format is a published standard, so a library fits it exactly, and split line endings and multi-line data are easy to get subtly wrong. Version 4 needs Node.js 22.12, and the dashboard still supports 20.19 |
| A stream that ends cleanly | Retry | Treat it as final | botsignal restarting is routine, and the user should not have to refresh the page after it |
| A silent connection | Give up after 45 seconds and retry | Wait until the connection closes; a shorter limit | A hung daemon would otherwise look connected indefinitely. Three missed comments rule out a single late one, and a mistaken retry costs only a fresh snapshot |
| Source of last-updated times | botsignal's time | The browser's time on every live event | Order and age then match what botsignal reports, before and after a reconnect |
| Address of botsignal | Fixed at `127.0.0.1:3456` | Host and port fields on the form | It matches botsignal's default, and a second field would complicate setup for a rare need |
| Where the key is stored | Browser local storage | Asking on every visit | Pasting a key on each visit defeats a dashboard meant to stay open. botsignal listens only on the local machine by default |

## Open Questions & Future Decisions

### Deferred

1. botsignal's port can be changed in its settings, but the dashboard cannot follow it.
2. Browsers allow six HTTP/1.1 connections to one address, and each open dashboard tab holds one for its stream. With six tabs open, Navigate requests and further tabs wait. Sharing one stream between tabs would lift this.

## Relies on

- The color of the Disconnect link is chosen against the page's backdrop as seen through the header (`theme` § Backdrop, THEME-BACKDROP-002 and THEME-BACKDROP-004). Pinned by "is readable in the light header" and "is readable in the dark header" in `src/__tests__/DisconnectLink.test.tsx`.

The other owner is [botsignal](https://github.com/jmbeach/botsignal), whose decisions are published in its `docs/intent/`. Reliance on it is unpinned: the tests here use hand-written events and responses.

- The list is built from the event stream (`event-stream` § Events on the wire, STREAM-015, STREAM-016, STREAM-018, STREAM-019, STREAM-021, and STREAM-035).
- Missed events are recovered from a fresh snapshot (`event-stream` § The snapshot and § Falling behind, STREAM-015 and STREAM-023).
- The silence limit is sized from how often botsignal sends comments (`event-stream` § Events on the wire, STREAM-037).
- The dashboard's page may call botsignal and read its answers, refusals included (`event-stream` § Browser access, STREAM-041 and STREAM-044).
- Session fields and their absent values are read as the registry records them (`session-registry` § The `Session` record, REG-001 to REG-003).
- The key is sent in the form every endpoint accepts, and a refusal is recognized by its response (`auth` § Bearer middleware, AUTH-012 and AUTH-016).
- Navigate requests rely on what the endpoint does with a session and its pane (`session-registry` § Navigation, REG-029 and REG-030).

## References

- [High-level design](../../high-level-design.md): the thin client tenet, updates are pushed, no server of its own, and agent-specific knowledge stays at the edges, and saved values follow the project's name.
