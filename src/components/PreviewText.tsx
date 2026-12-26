import type { ReactNode } from "react";

// A fenced block (group 1 is its lines), or inline code (group 2).
const CODE =
  /^[ \t]*```[^`\n]*\n((?:[^\n]*\n)*?)[ \t]*```[ \t\r]*(?:\n|$)|(?<!`)`([^`\n]+)`(?!`)/gm;

/** Words from a transcript, with the code in them set apart. */
// @spec TRANSCRIPT-SHOW-006, TRANSCRIPT-SHOW-007, TRANSCRIPT-SHOW-009, TRANSCRIPT-SHOW-010, TRANSCRIPT-SHOW-011, TRANSCRIPT-SHOW-013
export default function PreviewText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let end = 0;

  for (const match of text.matchAll(CODE)) {
    const [whole, block, inline] = match;
    parts.push(text.slice(end, match.index));
    parts.push(
      inline === undefined ? (
        <code
          key={match.index}
          className="block my-1 rounded bg-gray-700 px-2 py-1"
        >
          {block.replace(/\r?\n$/, "")}
        </code>
      ) : (
        <code
          key={match.index}
          className="rounded bg-gray-700 box-decoration-clone px-1"
        >
          {inline}
        </code>
      ),
    );
    end = match.index + whole.length;
  }

  parts.push(text.slice(end));
  return <>{parts}</>;
}
