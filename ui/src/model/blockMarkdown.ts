export interface Inline {
  kind: "text" | "strong" | "em" | "code";
  text: string;
}

export type MarkdownBlock =
  | { kind: "heading"; level: 1 | 2 | 3; inlines: Inline[] }
  | { kind: "paragraph"; inlines: Inline[] }
  | { kind: "list"; items: Inline[][] };

const headingLine = /^(#{1,6})\s+(.*)$/;
const bulletLine = /^\s*[-*]\s+(.*)$/;
const styledSpan = /\*\*(?=\S)([^*]+?)(?<=\S)\*\*|\*(?=\S)([^*]+?)(?<=\S)\*|`([^`]+)`/g;

export function parseInline(text: string): Inline[] {
  const inlines: Inline[] = [];
  let cursor = 0;
  for (const match of text.matchAll(styledSpan)) {
    const start = match.index ?? 0;
    if (start > cursor) {
      inlines.push({ kind: "text", text: text.slice(cursor, start) });
    }
    inlines.push(styledInline(match));
    cursor = start + match[0].length;
  }
  if (cursor < text.length) {
    inlines.push({ kind: "text", text: text.slice(cursor) });
  }
  return inlines;
}

function styledInline(match: RegExpMatchArray): Inline {
  const [, strong, emphasis, code] = match;
  if (strong !== undefined) {
    return { kind: "strong", text: strong };
  }
  if (emphasis !== undefined) {
    return { kind: "em", text: emphasis };
  }
  return { kind: "code", text: code ?? "" };
}

function levelOf(hashes: string): 1 | 2 | 3 {
  if (hashes.length === 1) {
    return 1;
  }
  return hashes.length === 2 ? 2 : 3;
}

export function parseMarkdown(source: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let paragraph: string[] = [];
  let list: Inline[][] | null = null;

  const closeParagraph = (): void => {
    if (paragraph.length > 0) {
      blocks.push({ kind: "paragraph", inlines: parseInline(paragraph.join(" ")) });
      paragraph = [];
    }
  };
  const closeList = (): void => {
    if (list !== null) {
      blocks.push({ kind: "list", items: list });
      list = null;
    }
  };

  for (const line of source.split("\n")) {
    const trimmed = line.trim();
    const heading = headingLine.exec(trimmed);
    if (heading !== null) {
      closeParagraph();
      closeList();
      blocks.push({
        kind: "heading",
        level: levelOf(heading[1] ?? ""),
        inlines: parseInline(heading[2] ?? ""),
      });
      continue;
    }
    const bullet = bulletLine.exec(line);
    if (bullet !== null) {
      closeParagraph();
      if (list === null) {
        list = [];
      }
      list.push(parseInline(bullet[1] ?? ""));
      continue;
    }
    closeList();
    if (trimmed === "") {
      closeParagraph();
    } else {
      paragraph.push(trimmed);
    }
  }
  closeParagraph();
  closeList();
  return blocks;
}
