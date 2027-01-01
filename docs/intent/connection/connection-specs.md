# Connection Specs

Design: [connection-design.md](connection-design.md)

## API key

- [x] **CONN-KEY-001**: While no API key is saved, the dashboard shall show a form asking for one.
- [x] **CONN-KEY-002**: When the user submits an API key, the dashboard shall save it in the browser and connect to botsignal with it.
- [x] **CONN-KEY-003**: When the page loads with a saved API key, the dashboard shall connect to botsignal without asking for the key.
- [x] **CONN-KEY-004**: When the user clicks Disconnect, the dashboard shall forget the saved API key and show the API key form.
- [x] **CONN-KEY-005**: If botsignal answers an event stream request with `401`, then the dashboard shall forget the API key and show the API key form with a message that the key was rejected.
- [x] **CONN-KEY-006**: When the page loads with an API key saved only as `claude-garden-token`, the dashboard shall move it to `bot-garden-token` and connect with it.
- [x] **CONN-KEY-007**: When the page loads with API keys saved as both `bot-garden-token` and `claude-garden-token`, the dashboard shall connect with the first and remove the second.
- [x] **CONN-KEY-008**: When the dashboard forgets the API key, it shall remove both `bot-garden-token` and `claude-garden-token` from the browser.
- [x] **CONN-KEY-009**: The dashboard shall show the Disconnect link with a contrast of at least 4.5:1 against the header over every color of the page's backdrop, both at rest and while hovered, in light and dark mode.
- [x] **CONN-KEY-010**: While in light mode, the dashboard shall show the Disconnect link with a contrast of at least 4.5:1 against the header, whatever scrolls beneath it.

## Event stream

- [x] **CONN-STREAM-001**: When connecting, the dashboard shall request `GET http://127.0.0.1:3456/events` with the API key as a bearer token in the `Authorization` header.
- [x] **CONN-STREAM-012**: The dashboard shall not put the API key in the URL of any request.
- [x] **CONN-STREAM-002**: While there is no API key, the dashboard shall not request an event stream.
- [x] **CONN-STREAM-003**: When an event stream that botsignal accepted ends or fails, the dashboard shall schedule a retry, whether or not the stream ended cleanly.
- [x] **CONN-STREAM-010**: If botsignal answers an event stream request with any status other than `200` or `401`, or the request fails without an answer, then the dashboard shall keep the API key and schedule a retry.
- [x] **CONN-STREAM-013**: If botsignal answers an event stream request with `401`, then the dashboard shall not schedule a retry.
- [x] **CONN-STREAM-004**: When scheduling event stream retries, the dashboard shall wait one second before the first retry with an API key and double the wait before each later one.
- [x] **CONN-STREAM-005**: When scheduling an event stream retry, the dashboard shall wait no more than thirty seconds.
- [x] **CONN-STREAM-006**: When botsignal answers an event stream request with `200`, the dashboard shall reset the wait before the next retry to one second.
- [x] **CONN-STREAM-014**: If not a single byte, whether of an event or a comment (STREAM-037 in botsignal), arrives on an accepted event stream for 45 seconds, then the dashboard shall cancel the stream and schedule a retry.
- [x] **CONN-STREAM-015**: If botsignal has not answered an event stream request after 45 seconds, then the dashboard shall cancel the request and schedule a retry.
- [x] **CONN-STREAM-007**: When the API key is removed or changed, or the page is closed, the dashboard shall cancel its event stream request, whether or not botsignal has answered it.
- [x] **CONN-STREAM-011**: When the API key is removed or changed, or the page is closed, the dashboard shall cancel any scheduled event stream retry.
- [x] **CONN-STREAM-008**: When an event stream request that the dashboard has cancelled later delivers an answer or data, ends, or fails, the dashboard shall ignore it: the session list, the status, the retry schedule, and the saved API key stay as they are.

## Reading the stream

- [x] **CONN-READ-001**: When an event arrives split across several chunks of the event stream, the dashboard shall apply it once, after its last part has arrived.
- [x] **CONN-READ-002**: When one chunk of the event stream holds several events, the dashboard shall apply all of them in the order they were sent.
- [x] **CONN-READ-003**: When a character's UTF-8 bytes are split between two chunks of the event stream, the dashboard shall read that character intact.
- [x] **CONN-READ-004**: When a comment arrives on the event stream, the dashboard shall leave the session list unchanged.
- [x] **CONN-READ-005**: If an event stream stops before the blank line that completes an event, then the dashboard shall ignore that event.

## Status

- [x] **CONN-STATUS-001**: While the first event stream request since an API key was submitted or loaded has been neither accepted nor failed, the dashboard shall show the status as connecting.
- [x] **CONN-STATUS-002**: While an event stream that botsignal answered with `200` is open, the dashboard shall show the status as connected.
- [x] **CONN-STATUS-003**: While waiting to retry or retrying an event stream request, the dashboard shall show the status as reconnecting.

## Session list

- [x] **CONN-LIST-001**: When a `snapshot` event arrives, whether it is the first event of a stream or a later one, the dashboard shall replace the whole session list with the sessions in it.
- [x] **CONN-LIST-002**: When a `session_added` event arrives for a session ID not in the list, the dashboard shall add that session.
- [x] **CONN-LIST-003**: When a `session_added` event arrives for a session ID already in the list, the dashboard shall replace that session.
- [x] **CONN-LIST-004**: When a `session_updated` event arrives for a session ID already in the list, the dashboard shall replace that session.
- [x] **CONN-LIST-005**: When a `session_updated` event arrives for a session ID not in the list, the dashboard shall add that session.
- [x] **CONN-LIST-008**: When a `session_removed` event arrives, the dashboard shall remove the session with that ID from the list.
- [x] **CONN-LIST-009**: If an event on the event stream has an unknown name, data that is not valid JSON, or a payload without what its name calls for (a list of sessions for `snapshot`, a session with an ID for `session_added` and `session_updated`, a session ID for `session_removed`), then the dashboard shall ignore that event and continue reading the same stream.
- [x] **CONN-LIST-012**: If a session in a `snapshot` event has no session ID, then the dashboard shall leave out that session and apply the rest of the snapshot.
- [x] **CONN-LIST-010**: While the API key stays the same, from when an event stream stops until the next `snapshot` arrives, the dashboard shall keep showing the last known session list.
- [x] **CONN-LIST-011**: When the API key is forgotten or changed, the dashboard shall empty the session list.

## Session data

- [x] **CONN-DATA-001**: When a session in a `snapshot` event has a last-updated time, the dashboard shall use that time.
- [x] **CONN-DATA-002**: When a session in a `session_added` or `session_updated` event has a last-updated time, the dashboard shall use that time.
- [x] **CONN-DATA-004**: If botsignal sends a session without a value for a field other than its session ID, or with a last-updated time that cannot be read, then the dashboard shall treat that value as absent rather than substitute one.

## Requests

- [x] **CONN-REQ-001**: When asked to navigate to a session, `connection` shall send `POST /navigate` to botsignal with the session ID and the API key as a bearer token.
- [x] **CONN-REQ-002**: If botsignal refuses a navigate request, then `connection` shall report to its caller that the request failed.
- [x] **CONN-REQ-003**: If a navigate request gets no answer from botsignal, then `connection` shall report to its caller that the request failed.
