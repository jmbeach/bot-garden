# Transcript Specs

Design: [transcript-design.md](transcript-design.md)

## Choosing the preview

- [x] **TRANSCRIPT-PICK-001**: Where a session's latest transcript entries include a message in words from the user or the agent, the preview shall be the newest such message, even if tool activity is newer.
- [x] **TRANSCRIPT-PICK-002**: Where the entries include no message in words but include a tool call with a command, and that call is the newest tool call, the preview shall be its command.
- [x] **TRANSCRIPT-PICK-003**: Where the entries include no message in words and the newest tool call has no command, the preview shall be the tool's name.
- [x] **TRANSCRIPT-PICK-004**: Where the entries include no message in words and no tool call, but record the user's last prompt, the preview shall be that prompt.
- [x] **TRANSCRIPT-PICK-005**: The preview shall never be the output of a tool.
- [x] **TRANSCRIPT-PICK-006**: The preview shall pass over text that the agent's software added, including local command records, reminders, and notifications.
- [x] **TRANSCRIPT-PICK-007**: If a transcript entry cannot be read, then the preview shall pass over it and use the other entries.
- [x] **TRANSCRIPT-PICK-008**: If the entries hold nothing to show, or there are no entries, then there shall be no preview.

## Display

- [x] **TRANSCRIPT-SHOW-001**: The preview shall start with "You" for the user's words and "Agent" for the agent's words and tool calls.
- [x] **TRANSCRIPT-SHOW-002**: The preview shall keep the line breaks of the text it shows.
- [x] **TRANSCRIPT-SHOW-003**: If the text does not fit in the preview panel, then the panel shall scroll rather than cut the text off.
- [x] **TRANSCRIPT-SHOW-004**: The preview panel's scrollbar shall be the browser's thin scrollbar, with a gray thumb that has a contrast of at least 3:1 with the panel and a transparent track, in both the light and dark themes.
- [x] **TRANSCRIPT-SHOW-005**: The "You" and "Agent" labels shall have a contrast of at least 4.5:1 with the preview panel, and a lower contrast than the words they introduce, in both the light and dark themes.
- [x] **TRANSCRIPT-SHOW-006**: Where a message in words or the user's last prompt has text between two single backticks on the same line, the preview shall show that text with slight padding and a background that differs from the panel's, without the backticks.
- [x] **TRANSCRIPT-SHOW-007**: Where a message in words or the user's last prompt has a fenced block (an opening line of three backticks and an optional language name, and a later closing line of only three backticks, either of which may be indented), the preview shall show the lines between them as a block with a background that differs from the panel's, without the opening and closing lines.
- [x] **TRANSCRIPT-SHOW-008**: The preview shall show a tool call's command or name exactly as it is, including any markdown and addresses.
- [x] **TRANSCRIPT-SHOW-009**: If a backtick, an opening fence, an emphasis marker (`*`, `_`, `**`, or `__`), or a square bracket has no closing partner, then the preview shall show it as plain text and keep all the text after it.
- [x] **TRANSCRIPT-SHOW-010**: The preview shall show any HTML, and the characters that mark headings, lists, tables, images, and quotes in markdown, as they were written.
- [x] **TRANSCRIPT-SHOW-011**: The preview shall keep the line breaks and spaces of text inside code.
- [x] **TRANSCRIPT-SHOW-012**: If a line of the preview, in code or not, is too long for the panel, then the preview shall wrap it, breaking inside a word if needed.
- [x] **TRANSCRIPT-SHOW-013**: Code in the preview shall have a contrast of at least 4.5:1 with its background, for the user's and the agent's words, in both the light and dark themes.
- [x] **TRANSCRIPT-SHOW-014**: Where a message in words or the user's last prompt has text between two `**` or two `__` markers on the same line, the preview shall show that text in bold without the markers.
- [x] **TRANSCRIPT-SHOW-015**: Where a message in words or the user's last prompt has text between two `*` or two `_` markers on the same line, the preview shall show that text in italic without the markers.
- [x] **TRANSCRIPT-SHOW-016**: Where bold text, italic text, or inline code in the preview is inside other bold or italic text or a link's label, the preview shall apply the formatting of both.
- [x] **TRANSCRIPT-SHOW-017**: Where a message in words or the user's last prompt has `[label](address)` with a label that is not blank and a complete `http:` or `https:` address, the preview shall show the label as a link to that address, without the brackets or the address.
- [x] **TRANSCRIPT-SHOW-018**: Where a message in words or the user's last prompt has an `http://` or `https://` address written on its own, the preview shall show it as a link to that address, leaving out of the link any punctuation that ends the sentence and any closing bracket whose opening bracket is outside the address.
- [x] **TRANSCRIPT-SHOW-019**: If a label's destination is not a complete `http:` or `https:` address, then the preview shall show the brackets and the destination as they were written, without a link.
- [x] **TRANSCRIPT-SHOW-020**: When the user follows a link in the preview, the dashboard shall open it in a new tab that has no access to the dashboard and is not told where the link came from.
- [x] **TRANSCRIPT-SHOW-021**: The preview shall underline links.
- [x] **TRANSCRIPT-SHOW-022**: Links in the preview shall have a contrast of at least 4.5:1 with the panel, for the user's and the agent's words, in both the light and dark themes.
- [x] **TRANSCRIPT-SHOW-023**: While a link in the preview has keyboard focus, the preview shall show an outline around it.
- [x] **TRANSCRIPT-SHOW-024**: The preview shall not format emphasis markers, links, or addresses inside inline code or a fenced block.
- [x] **TRANSCRIPT-SHOW-025**: If a `*` or `_` marker has a letter, a digit, or a slash on its outer side, has a space on its inner side, or starts a file pattern such as `*.ts` or `**/`, then the preview shall show it as an ordinary character.
- [x] **TRANSCRIPT-SHOW-026**: The time the preview takes to format a message shall grow no faster than in proportion to the message's length, whatever characters the message contains.
