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
- [x] **TRANSCRIPT-SHOW-008**: The preview shall show a tool call's command or name exactly as it is, including any backticks.
- [x] **TRANSCRIPT-SHOW-009**: If a backtick or an opening fence has no closing partner, then the preview shall show it as plain text and keep all the text after it.
- [x] **TRANSCRIPT-SHOW-010**: The preview shall show markdown other than inline code and fenced blocks, and any HTML, as the characters that were written.
- [x] **TRANSCRIPT-SHOW-011**: The preview shall keep the line breaks and spaces of text inside code.
- [x] **TRANSCRIPT-SHOW-012**: If a line of the preview, in code or not, is too long for the panel, then the preview shall wrap it, breaking inside a word if needed.
- [x] **TRANSCRIPT-SHOW-013**: Code in the preview shall have a contrast of at least 4.5:1 with its background, for the user's and the agent's words, in both the light and dark themes.
