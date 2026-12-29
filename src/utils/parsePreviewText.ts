/** Text that looks the same throughout. */
export interface Piece {
  text: string;
  bold: boolean;
  italic: boolean;
  code: boolean;
}

/** A fenced block, a link, or the words between them. */
export type PreviewPart =
  | { block: string }
  | { address?: string; pieces: Piece[] };

interface TextToken {
  kind: "text" | "code";
  text: string;
}

/** A run of `*` or `_`, which may turn out to be ordinary characters. */
interface MarkerToken {
  kind: "marker";
  char: string;
  /** How many of its characters have no partner. */
  left: number;
  canOpen: boolean;
  canClose: boolean;
  opens: { bold: number; italic: number };
  closes: { bold: number; italic: number };
}

interface LinkToken {
  kind: "link";
  address: string;
  label: Token[];
}

type Token = TextToken | MarkerToken | LinkToken;

const FENCE_START = /^[ \t]*```[^`]*$/;
const FENCE_END = /^[ \t]*```[ \t\r]*$/;

const ADDRESS_START = /^https?:\/\//i;
const ADDRESS_STOP = /[\s<>"“”`|\\]/;
const SENTENCE_END = /[.,:;!?'*_~…’。，、！？([{]/;
const CLOSING: Record<string, string> = { ")": "(", "]": "[", "}": "{" };

// What may be next to a marker: on its outer side, and not on its inner side.
// Anything outside ASCII is allowed, since many scripts have no spaces.
const BEFORE_OPENING = /[\s([{"'|\-*_~>]|[^\0-\x7F]/;
const AFTER_CLOSING = /[\s)\]}"'|\-*_~<[.,;:!?]|[^\0-\x7F]/;
const NOT_AFTER_OPENING = /[\s)\]},;:|/]/;
const NOT_BEFORE_CLOSING = /[\s([{|\\]/;

function isAddress(text: string): boolean {
  if (!ADDRESS_START.test(text)) return false;
  try {
    return Boolean(new URL(text));
  } catch {
    return false;
  }
}

/** The end of the address that starts at `start`. */
function findAddressEnd(line: string, start: number): number {
  const open: Record<string, number> = { "(": 0, "[": 0, "{": 0 };
  let end = start;
  for (; end < line.length && !ADDRESS_STOP.test(line[end]); end++) {
    const char = line[end];
    if (char in open) open[char]++;
    else if (char in CLOSING && --open[CLOSING[char]] < 0) break;
  }
  while (end > start && SENTENCE_END.test(line[end - 1])) end--;
  return end;
}

/**
 * Where each "(" is closed, if that is before a space or a backtick. Found for
 * the whole line at once, so that unclosed ones cannot each cause a search.
 */
function pairParentheses(line: string): Map<number, number> {
  const pairs = new Map<number, number>();
  let open: number[] = [];
  for (const { 0: char, index } of line.matchAll(/[()\s`]/g)) {
    if (char === "(") open.push(index);
    else if (char !== ")") open = [];
    else if (open.length) pairs.set(open.pop()!, index);
  }
  return pairs;
}

function readMarker(line: string, start: number, run: string): Token {
  const char = run[0];
  const end = start + run.length;
  const before = line[start - 1] ?? " ";
  const after = line[end] ?? " ";
  // "*", for example, or a run too long to mean anything.
  if (run.length > 3 || before === after) return { kind: "text", text: run };

  // Quotes and letters beside "_" are more likely part of a name.
  const partOfName = (c: string) => char === "_" && /["'\p{L}\p{N}]/u.test(c);
  const startsPattern = run === "*" && after === ".";
  const startsExtension = after === "." && /\w/.test(line[end + 1] ?? " ");

  return {
    kind: "marker",
    char,
    left: run.length,
    canOpen:
      BEFORE_OPENING.test(before) &&
      !partOfName(before) &&
      !NOT_AFTER_OPENING.test(after) &&
      !startsPattern,
    canClose:
      AFTER_CLOSING.test(after) &&
      !partOfName(after) &&
      !NOT_BEFORE_CLOSING.test(before) &&
      !startsExtension,
    opens: { bold: 0, italic: 0 },
    closes: { bold: 0, italic: 0 },
  };
}

/** Finds the code and links in a line, and what may be emphasis markers. */
function readLine(line: string): Token[] {
  const special = /`+|\*+|_+|[[\]]|https?:\/\//gi;
  const parentheses = line.includes("](") ? pairParentheses(line) : new Map();
  const tokens: Token[] = [];
  // The tokens that hold a "[" which may start a label.
  let brackets: number[] = [];
  let end = 0;

  const addText = (to: number) => {
    if (to > end) tokens.push({ kind: "text", text: line.slice(end, to) });
    end = to;
  };

  for (let match; (match = special.exec(line)); special.lastIndex = end) {
    const [found] = match;
    const start = match.index;
    const next = start + found.length;
    addText(start);

    if (found === "`") {
      const close = line.indexOf("`", next);
      if (close > next && line[close + 1] !== "`") {
        tokens.push({ kind: "code", text: line.slice(next, close) });
        end = close + 1;
        continue;
      }
    } else if (found[0] === "*" || found[0] === "_") {
      tokens.push(readMarker(line, start, found));
      end = next;
      continue;
    } else if (found === "[") {
      // "![" starts an image, which is not formatted.
      if (!/[!\\]/.test(line[start - 1] ?? "")) brackets.push(tokens.length);
    } else if (found === "]") {
      const bracket = brackets.pop();
      const close = parentheses.get(next);
      if (bracket !== undefined && close !== undefined) {
        const address = line.slice(next + 1, close);
        if (!isAddress(address)) {
          // Emphasis markers in the destination are part of it.
          addText(close + 1);
          continue;
        }
        const label = tokens.slice(bracket + 1);
        if (label.some((t) => t.kind !== "text" || t.text.trim())) {
          tokens.length = bracket;
          tokens.push({
            kind: "link",
            address,
            label: label.flatMap((t) => (t.kind === "link" ? t.label : t)),
          });
          brackets = [];
          end = close + 1;
          continue;
        }
      }
    } else if (found.length > 1 && found[0] !== "`") {
      const addressEnd = findAddressEnd(line, start);
      const address = line.slice(start, addressEnd);
      if (!/[a-z\d]/i.test(line[start - 1] ?? "") && isAddress(address)) {
        const label: Token[] = [{ kind: "text", text: address }];
        tokens.push({ kind: "link", address, label });
        end = addressEnd;
      } else {
        // Passed over whole, so that no part of it is searched again.
        addText(addressEnd);
      }
      continue;
    }
    addText(next);
  }
  addText(line.length);
  return tokens;
}

/**
 * Pairs the markers. Those waiting for a partner are kept in a stack for each
 * character and length, so that finding a partner never needs a search.
 */
function pairMarkers(tokens: Token[]) {
  const waiting: Record<string, number[][]> = {
    "*": [[], [], [], []],
    _: [[], [], [], []],
  };
  const stacks = Object.values(waiting).flat();

  tokens.forEach((token, index) => {
    if (token.kind !== "marker") return;

    while (token.canClose && token.left) {
      // One marker cannot pair with two, but three can pair with either.
      const partner = Math.max(
        ...waiting[token.char].map((stack, length) =>
          length === token.left || length === 3 || token.left === 3
            ? (stack.at(-1) ?? -1)
            : -1,
        ),
      );
      if (partner < 0) break;

      // Markers between the two have lost their chance.
      for (const stack of stacks) {
        while (stack.length && stack.at(-1)! >= partner) stack.pop();
      }
      const opener = tokens[partner] as MarkerToken;
      const used = Math.min(opener.left, token.left, 2);
      const style = used === 2 ? "bold" : "italic";
      opener.opens[style]++;
      token.closes[style]++;
      opener.left -= used;
      token.left -= used;
      if (opener.left) waiting[opener.char][opener.left].push(partner);
    }
    if (token.canOpen && token.left) {
      waiting[token.char][token.left].push(index);
    }
  });
}

function addTokens(
  parts: PreviewPart[],
  tokens: Token[],
  outer = { bold: 0, italic: 0 },
  address?: string,
) {
  pairMarkers(tokens);
  let { bold, italic } = outer;

  const add = (text: string, code = false) => {
    if (!text) return;
    const piece = { text, bold: bold > 0, italic: italic > 0, code };
    let part = parts.at(-1);
    if (!part || "block" in part || part.address !== address) {
      part = { address, pieces: [] };
      parts.push(part);
    }
    const last = part.pieces.at(-1);
    if (
      last &&
      !last.code &&
      !code &&
      last.bold === piece.bold &&
      last.italic === piece.italic
    ) {
      last.text += text;
    } else {
      part.pieces.push(piece);
    }
  };

  for (const token of tokens) {
    if (token.kind === "link") {
      // A part of its own, even right after a link to the same address.
      parts.push({ address: token.address, pieces: [] });
      addTokens(parts, token.label, { bold, italic }, token.address);
    } else if (token.kind === "marker") {
      bold -= token.closes.bold;
      italic -= token.closes.italic;
      add(token.char.repeat(token.left));
      bold += token.opens.bold;
      italic += token.opens.italic;
    } else {
      add(token.text, token.kind === "code");
    }
  }
}

/** Splits words from a transcript into parts that are formatted differently. */
// @spec TRANSCRIPT-SHOW-006, TRANSCRIPT-SHOW-007, TRANSCRIPT-SHOW-009, TRANSCRIPT-SHOW-010, TRANSCRIPT-SHOW-011
// @spec TRANSCRIPT-SHOW-014, TRANSCRIPT-SHOW-015, TRANSCRIPT-SHOW-016, TRANSCRIPT-SHOW-017, TRANSCRIPT-SHOW-018
// @spec TRANSCRIPT-SHOW-019, TRANSCRIPT-SHOW-024, TRANSCRIPT-SHOW-025, TRANSCRIPT-SHOW-026
export function parsePreviewText(text: string): PreviewPart[] {
  const lines = text.split("\n");
  let lastFenceEnd = lines.length - 1;
  while (lastFenceEnd >= 0 && !FENCE_END.test(lines[lastFenceEnd])) {
    lastFenceEnd--;
  }
  const parts: PreviewPart[] = [];

  for (let i = 0; i < lines.length; i++) {
    if (i < lastFenceEnd && FENCE_START.test(lines[i])) {
      const start = i + 1;
      do i++;
      while (!FENCE_END.test(lines[i]));
      parts.push({
        block: lines.slice(start, i).join("\n").replace(/\r$/, ""),
      });
      continue;
    }
    const tokens = readLine(lines[i]);
    if (i < lines.length - 1) tokens.push({ kind: "text", text: "\n" });
    addTokens(parts, tokens);
  }
  return parts;
}
