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

### Formatting

Agents write markdown in their messages, and users often do too. The parts of it that belong inside a sentence are formatted, along with blocks of code, in messages in words and in the user's last prompt:

- **Inline code**: text between two single backticks on the same line. It gets a background of its own and slight padding.
- **A fenced block**: the lines between a line that starts with three backticks, which may also name a language, and the next line that holds only three backticks. Both of those lines may be indented. It becomes a block with a background of its own.
- **Bold**: text between `**` or `__`. **Italic**: text between `*` or `_`. Three markers make both. The two markers of a pair are on the same line.
- **A link**: `[label](address)`, shown as its label, or an address written on its own.

The characters that mark the formatting are not shown, and neither is a block's language name or the address behind a label. The preview is already monospace, so the background alone sets code apart. Code keeps its line breaks and spaces, and the color of the speaker's words.

Bold, italic, and inline code work inside each other and inside a link's label, but nothing inside code is formatted. Links do not nest.

Everything else is shown as it was written. That includes a marker without a partner, HTML, which is never treated as markup, and the characters that mark headings, lists, tables, images, and quotes. Words inside those are formatted like any others, so a list item can hold bold text. Nested and escaped markers get no special treatment.

A tool call is shown exactly as it is, because these characters mean something else in shell commands.

### Telling emphasis from code

Developers write `*` and `_` for many other reasons, often without backticks: `snake_case_name`, `__init__.py`, `*.ts`, `2 * 3 * 4`, `/path/_private/`. A marker therefore opens or closes emphasis only where it touches the emphasized words on one side and has a space, the end of the line, or suitable punctuation on the other. A marker beside a letter, a digit, or a slash on its outer side is an ordinary character, and so is one that starts a file pattern.

Where the two readings are hard to tell apart, the text is shown as written: a visible marker costs less than a name with characters missing. A name such as `__init__` standing alone is the exception, because it is written exactly like bold text.

### Links

Transcript text is not trusted, since an agent may repeat anything it has read. Only complete `http:` and `https:` addresses become links. A label with any other destination, such as `javascript:` or a relative path, is shown with its brackets and destination as written. So is one with nothing in its label, which would leave nothing to click.

Punctuation that ends the sentence is not part of an address written on its own, and neither is a closing bracket that has no opening bracket in the address.

A link opens in a new tab, so the dashboard stays where it is, and the page it opens learns nothing about the dashboard. It keeps the color of the speaker's words, which is readable on the panel and on code, and an underline marks it as a link. An outline shows when it has keyboard focus.

### Long and awkward messages

A message can be long, and it can hold long runs of markers that never pair up. The time to format it grows in step with its length, whatever it contains, so no message can freeze the dashboard.

## Transcript format

`transcript` reads the entries that Claude Code writes, as botsignal passes them through. Once botsignal offers one format for every agent, this component reads only that format, and recognizing text added by an agent's software becomes botsignal's work.

## Decisions & Alternatives

| Decision | Chosen | Alternatives Considered | Rationale |
|---|---|---|---|
| What to prefer | Words over newer tool activity | Always the newest entry | While an agent works, nearly every new entry is tool activity, so the newest entry seldom says what the session is about |
| Tool output | Never shown | Shown when it is newest | It is long or cryptic without its call |
| Speaker labels | "You" and "Agent" | `$` and `>`; the agent's product name | `$` also marks a command, so it is ambiguous, and botsignal does not say which agent a session belongs to |
| Formatting | Code, bold, italic, and links | Code only; headings, lists, and tables too | These are what agents use inside sentences, and their markers get in the way of reading. A few lines of preview have no room for document structure, and its markers read well enough as text |
| Reading markdown | A small parser of our own, about 2 kB of compressed JavaScript | A library: `marked` (about 21 kB), `markdown-to-jsx` (29 kB), or `react-markdown` (37 kB), against about 67 kB for the whole dashboard | A library treats a message as a document: it would have to be made to leave headings, lists, line breaks, and spacing as written, and it follows markdown's own rules, which make `__init__.py` partly bold. `marked` also produces HTML text, which is unsafe to insert. The cost is that the parser's rules are ours to maintain |
| Where emphasis ends | On the line where it starts | Across lines, as markdown allows | As with inline code, a stray marker cannot pair with one far away |
| Link color | The color of the speaker's words, underlined | A color for links | It is already readable for both speakers, and a third color would compete with the two that tell the speakers apart |
| Where inline code ends | On the line where it starts | Across lines, as markdown allows | A stray backtick cannot pair with one far away and turn the words between them into code |
| Long messages | A panel that scrolls | Cut off after two lines | The rest stays readable without leaving the dashboard |
| Styling the scrollbar | The standard `scrollbar-width` and `scrollbar-color` | `::-webkit-scrollbar` rules; hiding the scrollbar; a scrollbar drawn by the dashboard | Current browsers support the standard properties. Hiding it would remove the sign that there is more to read, and drawing one would mean reproducing wheel, touch, and keyboard scrolling |

## Open Questions & Future Decisions

### Deferred

1. Showing the pending tool call first while a session waits for a permission, since that is what the user must decide on.

## Relies on

- Each session carries its latest transcript entries as botsignal last sent them (`connection` § Keeping the session list, CONN-LIST-001 to CONN-LIST-004). Pinned by "updates the preview when botsignal sends new transcript entries" in `src/__tests__/LiveSessions.test.tsx`.
- How far back those entries reach is botsignal's choice ([botsignal](https://github.com/jmbeach/botsignal) `transcripts` § The transcript readers, TRANS-001). Unpinned.
- Tests of the whole page receive sessions through the fake event stream (`connection` § Fake event stream for tests). Pinned by "updates the preview when botsignal sends new transcript entries" in `src/__tests__/LiveSessions.test.tsx`.

## References

- [High-level design](../../high-level-design.md): the thin client tenet, and agent-specific knowledge stays at the edges.
