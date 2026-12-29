import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PreviewText from "../PreviewText";
import SessionTile from "../SessionTile";
import { parsePreviewText } from "../../utils/parsePreviewText";
import {
  backgroundOver,
  contrast,
  textColor,
  type Theme,
} from "../../test/contrast";

/** The formatted text as HTML, with only the attributes that matter here. */
function format(text: string): string {
  const { container, unmount } = render(<PreviewText text={text} />);
  for (const element of container.querySelectorAll("*")) {
    for (const name of element.getAttributeNames()) {
      if (name !== "href") element.removeAttribute(name);
    }
  }
  const html = container.innerHTML;
  unmount();
  return html;
}

function expectAsWritten(text: string) {
  const { container, unmount } = render(<PreviewText text={text} />);
  expect(container.textContent).toBe(text);
  expect(container.children).toHaveLength(0);
  unmount();
}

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
  return { panel, words: panel.children[1] };
}

const link = (address: string, label = address) =>
  `<a href="${address}">${label}</a>`;

describe("bold and italic in the preview", () => {
  // @spec TRANSCRIPT-SHOW-014
  it.each([
    ["**Done**", "<strong>Done</strong>"],
    ["__Done__", "<strong>Done</strong>"],
    ["- **Note:** two words", "- <strong>Note:</strong> two words"],
    ["(**a**), **b**.", "(<strong>a</strong>), <strong>b</strong>."],
    ["这是**重点**内容", "这是<strong>重点</strong>内容"],
  ])("shows %s in bold", (text, html) => {
    expect(format(text)).toBe(html);
  });

  // @spec TRANSCRIPT-SHOW-015
  it.each([
    ["*really*", "<em>really</em>"],
    ["_really_", "<em>really</em>"],
    ["Is it *that* bad?", "Is it <em>that</em> bad?"],
    ["_snake_case is fine_", "<em>snake_case is fine</em>"],
    ["* item with *stress*", "* item with <em>stress</em>"],
  ])("shows %s in italic", (text, html) => {
    expect(format(text)).toBe(html);
  });

  // @spec TRANSCRIPT-SHOW-016
  it.each([
    ["***both***", "<strong><em>both</em></strong>"],
    ["**_both_**", "<strong><em>both</em></strong>"],
    ["*__both__*", "<strong><em>both</em></strong>"],
    ["**a *b***", "<strong>a </strong><strong><em>b</em></strong>"],
    ["***a* b**", "<strong><em>a</em></strong><strong> b</strong>"],
    ["**`npm test`**", "<strong><code>npm test</code></strong>"],
    ["*run `ls`*", "<em>run </em><em><code>ls</code></em>"],
    [
      "[**a** `b`](https://x.dev)",
      link("https://x.dev", "<strong>a</strong> <code>b</code>"),
    ],
    ["**[a](https://x.dev)**", link("https://x.dev", "<strong>a</strong>")],
  ])("combines formatting in %s", (text, html) => {
    expect(format(text)).toBe(html);
  });

  // @spec TRANSCRIPT-SHOW-014, TRANSCRIPT-SHOW-015
  it("is styled so that it shows in a monospace font", () => {
    const { container } = render(<PreviewText text="**a** *b*" />);
    expect(container.querySelector("strong")).toHaveClass("font-bold");
    expect(container.querySelector("em")).toHaveClass("italic");
  });

  // @spec TRANSCRIPT-SHOW-014, TRANSCRIPT-SHOW-017
  it("and links work in the user's last prompt", () => {
    const { words } = renderEntry({
      type: "last-prompt",
      lastPrompt: "**Read** https://x.dev",
    });
    expect(words.querySelector("strong")).toHaveTextContent("Read");
    expect(words.querySelector("a")).toHaveTextContent("https://x.dev");
  });
});

describe("text that only looks like emphasis", () => {
  // @spec TRANSCRIPT-SHOW-025
  it.each([
    "snake_case_name and other_snake_name",
    "__init__.py and __main__.py",
    "self.__init__() calls",
    "*.ts",
    "*.ts and foo.*",
    "src/*.ts, lib/*.js",
    "**/*.ts and **/node_modules/**",
    "2 * 3 * 4",
    "2*3*4 and 2**3**4",
    "/path/_private/",
    "/path/_private_/file",
    "* one\n* two\n* three",
    "f(*args, **kwargs) and g(*args, **kwargs)",
    "count(*), sum(*)",
    'origin: "*", "*"',
    "chunk-*-a, chunk-*-b",
    "char *a, *b;\nint* c, d*",
    "/* one */ /** two **/",
    "_id, _rev",
    "** a ** and * b *",
    "***\n---\n* * *",
    "\\*not italic\\*",
  ])("is shown as written: %j", (text) => {
    expectAsWritten(text);
  });

  // @spec TRANSCRIPT-SHOW-009
  it.each([
    "**bold",
    "bold**",
    "**a*",
    "_a*",
    "*one line\nthe next*",
    "****a****",
    "[label",
    "label](",
    "[label] (https",
    "[a](b",
    "****",
    "[]()",
  ])("is a marker without a partner: %j", (text) => {
    expectAsWritten(text);
  });

  // @spec TRANSCRIPT-SHOW-009
  it("keeps a stray marker beside or inside formatted text", () => {
    expect(format("*a **b*")).toBe("<em>a **b</em>");
    expect(format("***a**")).toBe("*<strong>a</strong>");
    expect(format("**[a**](https://x.dev)")).toBe(
      `**${link("https://x.dev", "a**")}`,
    );
  });
});

describe("links in the preview", () => {
  // @spec TRANSCRIPT-SHOW-017
  it.each([
    ["See [the docs](https://x.dev/a).", "https://x.dev/a", "the docs"],
    ["[a](http://localhost:3000)", "http://localhost:3000", "a"],
    ["[a](https://x.dev/b_(c))", "https://x.dev/b_(c)", "a"],
    ["[a [b]](https://x.dev)", "https://x.dev", "a [b]"],
    ["[https://a.dev](https://b.dev)", "https://b.dev", "https://a.dev"],
    ["[a_b](https://x.dev/_c_/**d**)", "https://x.dev/_c_/**d**", "a_b"],
  ])("show the label of %s", (text, address, label) => {
    const { container } = render(<PreviewText text={text} />);
    const links = container.querySelectorAll("a");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", address);
    expect(links[0].textContent).toBe(label);
    expect(container.textContent).toBe(
      text.replace(`[${label}](${address})`, label),
    );
  });

  // @spec TRANSCRIPT-SHOW-018
  it.each([
    ["Open https://x.dev/a.", "https://x.dev/a"],
    ["(see https://x.dev/a)", "https://x.dev/a"],
    ["Is it https://x.dev/a?b=c&d=e#f?!", "https://x.dev/a?b=c&d=e#f"],
    ["https://x.dev/a_(b), then", "https://x.dev/a_(b)"],
    ["'https://x.dev', \"https", "https://x.dev"],
    ["<https://x.dev>", "https://x.dev"],
    ["at http://localhost:5173/", "http://localhost:5173/"],
    ["at http://[::1]:5173/ now", "http://[::1]:5173/"],
    ["https://x.dev/snake_case_/__init__.py", undefined],
    ["| https://x.dev | b |", "https://x.dev"],
  ])("include the address in %s", (text, address = text) => {
    const { container } = render(<PreviewText text={text} />);
    const links = container.querySelectorAll("a");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", address);
    expect(links[0].textContent).toBe(address);
    expect(container.textContent).toBe(text);
  });

  // @spec TRANSCRIPT-SHOW-016, TRANSCRIPT-SHOW-018
  it("can be a bold address", () => {
    expect(format("**https://x.dev**, ok")).toBe(
      `${link("https://x.dev", "<strong>https://x.dev</strong>")}, ok`,
    );
  });

  // @spec TRANSCRIPT-SHOW-019
  it.each([
    "[a](javascript:alert(1))",
    "[a](JavaScript:alert(1))",
    "[a](data:text/html,<script>alert(1)</script>)",
    "[a](file:///etc/passwd)",
    "[a](./docs/_b_/c.md)",
    "[a](/docs/*b*)",
    "[a](#part)",
    "[a](//x.dev)",
    "[a](https:x.dev)",
    "[a](https://)",
    "[ ]( )",
    "javascript:alert(1) file:///etc/passwd www.x.dev",
    "https:// and http://...",
  ])("do not include %s", (text) => {
    expectAsWritten(text);
  });

  // @spec TRANSCRIPT-SHOW-017
  it("need a label", () => {
    const { container } = render(<PreviewText text="[ ](https://x.dev)" />);
    expect(container.textContent).toBe("[ ](https://x.dev)");
  });

  // @spec TRANSCRIPT-SHOW-010
  it("do not replace an image", () => {
    const text = "![shot](https://x.dev/a.png)";
    const { container } = render(<PreviewText text={text} />);
    expect(container.textContent).toBe(text);
    expect(container.querySelector("img")).toBeNull();
  });

  // @spec TRANSCRIPT-SHOW-020
  it.each(["[a](https://x.dev)", "https://x.dev"])(
    "open in a new tab: %s",
    (text) => {
      render(<PreviewText text={text} />);
      const found = screen.getByRole("link");
      expect(found).toHaveAttribute("target", "_blank");
      expect(found).toHaveAttribute("rel", "noopener noreferrer");
    },
  );

  // @spec TRANSCRIPT-SHOW-021, TRANSCRIPT-SHOW-023
  it("are underlined, and outlined when reached by keyboard", async () => {
    render(<PreviewText text="[a](https://x.dev)" />);
    await userEvent.tab();
    const found = screen.getByRole("link");
    expect(found).toHaveFocus();
    expect(found).toHaveClass(
      "underline",
      "focus-visible:outline-2",
      "focus-visible:outline-current",
    );
  });

  const themes: Theme[] = ["light", "dark"];
  const speakers = ["user", "assistant"];
  // @spec TRANSCRIPT-SHOW-022
  it.each(themes.flatMap((theme) => speakers.map((type) => ({ theme, type }))))(
    "are readable in the $type's words in $theme mode",
    ({ theme, type }) => {
      const { panel, words } = renderEntry({
        type,
        message: { content: "[a](https://x.dev)" },
      });
      // A link has no color of its own, so it has that of the words.
      expect(words.querySelector("a")!.className).not.toMatch(
        /(^|[\s:])(text|bg|opacity)-/,
      );
      const [background] = backgroundOver(panel, theme, [[0, 0, 0]]);
      expect(
        contrast(textColor(words, theme), background),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );

  // @spec TRANSCRIPT-SHOW-012
  it("wrap when they are long", () => {
    const { panel, words } = renderEntry({
      type: "user",
      message: { content: `https://x.dev/${"a".repeat(500)}` },
    });
    expect(panel).toHaveClass("wrap-anywhere");
    expect(words.querySelector("a")!.className).not.toMatch(
      /wrap-|whitespace-|truncate|inline-block/,
    );
  });
});

describe("text that is never formatted", () => {
  const markdown = "**a** _b_ [c](https://x.dev) https://y.dev";

  // @spec TRANSCRIPT-SHOW-024
  it("is inside code", () => {
    expect(format(`\`${markdown}\``)).toBe(`<code>${markdown}</code>`);
    expect(format("```\n" + markdown + "\n```")).toBe(
      `<code>${markdown}</code>`,
    );
    expect(format("*a `b* c`")).toBe("*a <code>b* c</code>");
  });

  // @spec TRANSCRIPT-SHOW-008
  it("is a tool call", () => {
    const { words } = renderEntry({
      type: "assistant",
      message: {
        content: [
          { type: "tool_use", name: "Bash", input: { command: markdown } },
        ],
      },
    });
    expect(words.textContent).toBe(`$ ${markdown}`);
    expect(words.children).toHaveLength(0);
  });
});

describe("awkward messages", () => {
  const LENGTH = 60_000;
  const expectQuick = (text: string) => {
    const start = performance.now();
    parsePreviewText(text);
    expect(performance.now() - start).toBeLessThan(500);
  };

  // Long enough that work growing with the square of the length takes far
  // longer than the limit, which itself is generous for slow machines.
  // @spec TRANSCRIPT-SHOW-026
  it.each([
    "*",
    "_",
    "[",
    "`",
    "(",
    "* ",
    "*a ",
    "**a ",
    "_a ",
    "a* ",
    "*a **b ",
    "**a b* ",
    "`a ``",
    "``` ",
    "```\n",
    "```a\n",
    " ",
    "[a](",
    "[a](b",
    "[a](https://x",
    "![a](https://x",
    "[a](https://x ",
    "https://",
    "https://x.dev.",
    "https://x((",
    "[https://x ",
    "ahttps://x",
  ])("are formatted quickly: %j, repeated", (part) => {
    expectQuick(part.repeat(LENGTH / part.length));
  });

  // @spec TRANSCRIPT-SHOW-026
  it.each([
    ["[", "](b)"],
    ["[", "](https://x.dev)"],
    ["[a](", ")"],
    ["(", ")"],
    ["*a ", "a* "],
    ["**a *b ", "b* a** "],
    ["***a ", "a* "],
  ])("are formatted quickly: many %j, then many %j", (first, second) => {
    const count = LENGTH / (first.length + second.length);
    expectQuick(first.repeat(count) + second.repeat(count));
  });
});
