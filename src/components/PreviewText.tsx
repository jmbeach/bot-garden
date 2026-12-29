import { parsePreviewText, type Piece } from "../utils/parsePreviewText";

function formatPiece({ text, bold, italic, code }: Piece, key: number) {
  let shown = code ? (
    <code key={key} className="rounded bg-gray-700 box-decoration-clone px-1">
      {text}
    </code>
  ) : (
    text
  );
  if (italic) {
    shown = (
      <em key={key} className="italic">
        {shown}
      </em>
    );
  }
  if (bold) {
    shown = (
      <strong key={key} className="font-bold">
        {shown}
      </strong>
    );
  }
  return shown;
}

/** Words from a transcript, with their code, emphasis, and links formatted. */
// @spec TRANSCRIPT-SHOW-006, TRANSCRIPT-SHOW-007, TRANSCRIPT-SHOW-010, TRANSCRIPT-SHOW-013, TRANSCRIPT-SHOW-014, TRANSCRIPT-SHOW-015
// @spec TRANSCRIPT-SHOW-017, TRANSCRIPT-SHOW-018, TRANSCRIPT-SHOW-020, TRANSCRIPT-SHOW-021, TRANSCRIPT-SHOW-022, TRANSCRIPT-SHOW-023
export default function PreviewText({ text }: { text: string }) {
  return parsePreviewText(text).map((part, index) => {
    if ("block" in part) {
      return (
        <code key={index} className="block my-1 rounded bg-gray-700 px-2 py-1">
          {part.block}
        </code>
      );
    }
    const pieces = part.pieces.map(formatPiece);
    if (part.address === undefined) return pieces;
    return (
      <a
        key={index}
        href={part.address}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2 rounded-sm focus-visible:outline-2 focus-visible:outline-current"
      >
        {pieces}
      </a>
    );
  });
}
