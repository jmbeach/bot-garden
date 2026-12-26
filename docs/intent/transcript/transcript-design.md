---
parent: high-level-design
prefix: TRANSCRIPT
---

# Transcript

## Context and Design Philosophy

`transcript` turns the recent part of a session's transcript into a short preview, so the user can recall what a session is about and decide whether to go to it. It chooses what to show and how that text looks. `card` gives it a place.

## Choosing the preview

botsignal sends the latest entries of each session's transcript. The preview is the first of these that the entries contain:

1. **The newest message in words**, from the user or the agent.
2. **The newest tool call**, shown as its command, or as the tool's name when it has no command.
3. **The last prompt the user gave**, when the transcript records it separately.

Words come first even when a tool call is newer, because a sentence says what a session is about and a tool call seldom does. Tool output is never shown: a line such as "Updated task #4 status" means little away from the call that produced it.

Some entries look like messages but are not something the user or the agent said: records of local commands, reminders, notifications, and other text added by the agent's software. The preview passes over them, along with any entry it cannot read.

When nothing remains, there is no preview.

## How the preview looks

The preview is set in monospace on a dark panel, like a terminal. It starts with who spoke, "You" or "Agent", in a gray that is easy to read but quieter than the words it introduces. The labels are neutral because the dashboard serves any coding agent.

Line breaks are kept. The panel shows a few lines and scrolls for the rest, so a long message can be read in place without stretching its card. Text too long for a line wraps, even where it has no spaces, so it cannot widen the card.

The scrollbar is slim, with a gray thumb and no visible track, so it belongs to the dark panel instead of standing out from it. The panel is dark in both themes, so the scrollbar looks the same in both. The thumb has a contrast of at least 3:1 with the panel: quiet, but clear enough to show that there is more to read. Only its look is set. The browser still does the scrolling, and decides whether a scrollbar shows all the time or only during scrolling.

### Code

Agents mark code in their messages with backticks, and users often do too. Two patterns are formatted, in messages in words and in the user's last prompt:

- **Inline code**: text between two single backticks on the same line. It gets a background of its own and slight padding.
- **A fenced block**: the lines between a line that starts with three backticks, which may also name a language, and the next line that holds only three backticks. Both of those lines may be indented. It becomes a block with a background of its own.

The backticks and the language name are not shown, since the background takes their place. The preview is already monospace, so the background alone sets code apart. Code keeps its line breaks and spaces, and the color of the speaker's words.

Everything else is shown as it was written. That includes a backtick or fence without a partner, other markdown, and HTML, which is never treated as markup. Nested and escaped backticks get no special treatment.

A tool call is shown exactly as it is, because backticks mean something else in shell commands.

## Transcript format

`transcript` reads the entries that Claude Code writes, as botsignal passes them through. Once botsignal offers one format for every agent, this component reads only that format, and recognizing text added by an agent's software becomes botsignal's work.

## Decisions & Alternatives

| Decision | Chosen | Alternatives Considered | Rationale |
|---|---|---|---|
| What to prefer | Words over newer tool activity | Always the newest entry | While an agent works, nearly every new entry is tool activity, so the newest entry seldom says what the session is about |
| Tool output | Never shown | Shown when it is newest | It is long or cryptic without its call |
| Speaker labels | "You" and "Agent" | `$` and `>`; the agent's product name | `$` also marks a command, so it is ambiguous, and botsignal does not say which agent a session belongs to |
| Formatting | Only inline code and fenced blocks | A markdown library; headings, lists, and links too | Code is what is hardest to tell from words in a monospace preview. Two patterns do not justify a dependency, and a few lines of preview have no room for document structure |
| Where inline code ends | On the line where it starts | Across lines, as markdown allows | A stray backtick cannot pair with one far away and turn the words between them into code |
| Long messages | A panel that scrolls | Cut off after two lines | The rest stays readable without leaving the dashboard |
| Styling the scrollbar | The standard `scrollbar-width` and `scrollbar-color` | `::-webkit-scrollbar` rules; hiding the scrollbar; a scrollbar drawn by the dashboard | Current browsers support the standard properties. Hiding it would remove the sign that there is more to read, and drawing one would mean reproducing wheel, touch, and keyboard scrolling |

## Open Questions & Future Decisions

### Deferred

1. Showing the pending tool call first while a session waits for a permission, since that is what the user must decide on.

## Relies on

- Each session carries its latest transcript entries as botsignal last sent them (`connection` § Keeping the session list, CONN-LIST-001 to CONN-LIST-004). Pinned by "updates the preview when botsignal sends new transcript entries" in `src/__tests__/LiveSessions.test.tsx`.
- How far back those entries reach is botsignal's choice ([botsignal](https://github.com/jmbeach/botsignal) `transcripts` § The transcript readers, TRANS-001). Unpinned.

## References

- [High-level design](../../high-level-design.md): the thin client tenet, and agent-specific knowledge stays at the edges.
