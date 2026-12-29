import { render, screen } from "@testing-library/react";
import SessionTile from "../SessionTile";
import {
  backgroundOver,
  contrast,
  textColor,
  type Theme,
} from "../../test/contrast";

function renderEntry(entry: unknown) {
  render(
    <SessionTile
      session={{
        session_id: "abc-123",
        transcript_path: null,
        cwd: "/home/user/project",
        permission_mode: null,
        tmux_pane: null,
        terminal_app: null,
        current_state: "active",
        last_lines: [entry],
      }}
    />,
  );
  const panel = screen.getByTestId("transcript-preview");
  const [label, words] = panel.children;
  return { panel, label, words, code: [...panel.querySelectorAll("code")] };
}

type Speaker = "user" | "assistant";
const renderWords = (content: string, type: Speaker = "assistant") =>
  renderEntry({ type, message: { content } });

const themes: Theme[] = ["light", "dark"];
const speakers: Speaker[] = ["user", "assistant"];
const looks = themes.flatMap((theme) =>
  speakers.map((speaker) => ({ theme, speaker })),
);

// The panel is opaque, so what is behind it does not matter.
const panelColor = (panel: Element, theme: Theme) =>
  backgroundOver(panel, theme, [[0, 0, 0]])[0];

describe("preview labels", () => {
  // @spec TRANSCRIPT-SHOW-005
  it.each(looks)(
    "are readable but quieter than the $speaker's words in $theme mode",
    ({ theme, speaker }) => {
      const { panel, label, words } = renderWords("Fix it", speaker);
      const background = panelColor(panel, theme);
      const labelContrast = contrast(textColor(label, theme), background);

      expect(labelContrast).toBeGreaterThanOrEqual(4.5);
      expect(labelContrast).toBeLessThan(
        contrast(textColor(words, theme), background),
      );
    },
  );
});

describe("inline code in the preview", () => {
  // @spec TRANSCRIPT-SHOW-006
  it.each(speakers)("is set apart in the %s's words", (speaker) => {
    const { words, code } = renderWords("Run `npm test`, then `ls`.", speaker);

    expect(code.map((c) => c.textContent)).toEqual(["npm test", "ls"]);
    expect(words.textContent).toBe("Run npm test, then ls.");
    for (const c of code) {
      expect(c).toHaveClass("px-1");
      expect(c).not.toHaveClass("block");
    }
  });

  // @spec TRANSCRIPT-SHOW-006
  it("is set apart in the user's last prompt", () => {
    const { code } = renderEntry({
      type: "last-prompt",
      lastPrompt: "Rename `foo`",
    });
    expect(code.map((c) => c.textContent)).toEqual(["foo"]);
  });
});

describe("fenced blocks in the preview", () => {
  // @spec TRANSCRIPT-SHOW-007
  it.each([
    ["with a language name", "Try:\n```bash\nnpm test\n```\nDone"],
    ["without a language name", "Try:\n```\nnpm test\n```\nDone"],
    ["with indented fences", "Try:\n  ```bash\nnpm test\n  ```  \nDone"],
    ["with Windows line breaks", "Try:\r\n```bash\r\nnpm test\r\n```\r\nDone"],
  ])("become blocks %s", (_, message) => {
    const { words, code } = renderWords(message);

    expect(code.map((c) => c.textContent)).toEqual(["npm test"]);
    expect(code[0]).toHaveClass("block");
    expect(words.textContent).toMatch(/^Try:\r?\nnpm testDone$/);
  });

  // @spec TRANSCRIPT-SHOW-007
  it("can follow one another, and can be the whole message", () => {
    const { words, code } = renderWords("```\na\n```\n```js\nb\n```");
    expect(code.map((c) => c.textContent)).toEqual(["a", "b"]);
    expect(words.textContent).toBe("ab");
  });

  // @spec TRANSCRIPT-SHOW-007
  it("show backticks inside them as they are", () => {
    const { code } = renderWords("```js\nconst a = `b`;\n```");
    expect(code.map((c) => c.textContent)).toEqual(["const a = `b`;"]);
  });

  // @spec TRANSCRIPT-SHOW-011
  it("keep their line breaks and spaces", () => {
    const source = "  if (a) {\n\n    b(1,  2);\n  }";
    const { panel, code } = renderWords("```js\n" + source + "\n```");
    expect(code[0].textContent).toBe(source);
    expect(panel).toHaveClass("whitespace-pre-wrap");
    expect(code[0].className).not.toMatch(/whitespace-/);
  });
});

describe("preview text that is not formatted", () => {
  // @spec TRANSCRIPT-SHOW-008
  it.each([
    [{ command: "echo `date` `pwd`" }, "$ echo `date` `pwd`"],
    [{ command: "cat <<X\n```\na\n```\nX" }, "$ cat <<X\n```\na\n```\nX"],
    [{}, "`Tool`"],
  ])("is a tool call: %o", (input, shown) => {
    const { words, code } = renderEntry({
      type: "assistant",
      message: { content: [{ type: "tool_use", name: "`Tool`", input }] },
    });
    expect(words.textContent).toBe(shown);
    expect(code).toHaveLength(0);
  });

  // @spec TRANSCRIPT-SHOW-009
  it.each([
    "A stray ` here",
    "One ` on this line\nand one ` on the next",
    "Cut off:\n```bash\nnpm test\nnpm run build",
    "Not a closing line:\n```\nnpm test\n``` and more",
  ])("is a backtick or fence without a partner: %j", (message) => {
    const { words, code } = renderWords(message);
    expect(words.textContent).toBe(message);
    expect(code).toHaveLength(0);
  });

  // @spec TRANSCRIPT-SHOW-009
  it("is a stray backtick after code", () => {
    const { words, code } = renderWords("Use `a` or ` b");
    expect(words.textContent).toBe("Use a or ` b");
    expect(code).toHaveLength(1);
  });

  // @spec TRANSCRIPT-SHOW-010
  it("is HTML, or marks a heading, list, table, or quote", () => {
    const message =
      "# Title\n- one\n1. two\n| a | b |\n|---|---|\n> quote\n<b>x</b><img src=x>";
    const { words } = renderWords(message);
    expect(words.textContent).toBe(message);
    expect(words.children).toHaveLength(0);
  });

  // @spec TRANSCRIPT-SHOW-010
  it("is HTML inside code", () => {
    const { code } = renderWords("Use `<b>x</b>`");
    expect(code[0].textContent).toBe("<b>x</b>");
    expect(code[0].children).toHaveLength(0);
  });
});

describe("the look of code in the preview", () => {
  // @spec TRANSCRIPT-SHOW-012
  it("wraps lines that are too long, even without spaces", () => {
    const { panel, code } = renderWords("`a`\n```\nb\n```");
    expect(panel).toHaveClass("wrap-anywhere");
    for (const c of code) expect(c.className).not.toMatch(/wrap-|overflow-/);
  });

  // @spec TRANSCRIPT-SHOW-006, TRANSCRIPT-SHOW-007, TRANSCRIPT-SHOW-013
  it.each(looks)(
    "is readable on its own background in the $speaker's words in $theme mode",
    ({ theme, speaker }) => {
      const { panel, words, code } = renderWords("`a`\n```\nb\n```", speaker);
      const behind = panelColor(panel, theme);

      expect(code).toHaveLength(2);
      for (const c of code) {
        const [background] = backgroundOver(c, theme, [behind]);
        expect(c.className).not.toMatch(/text-/);
        expect(
          contrast(textColor(words, theme), background),
        ).toBeGreaterThanOrEqual(4.5);
        // Enough to see where code starts and ends.
        expect(contrast(background, behind)).toBeGreaterThan(1.5);
      }
    },
  );
});
