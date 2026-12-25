import { inlineRuns } from "./markdown";

export interface TextPart {
  text: string;
  mention: boolean;
}

const mentionPattern = /(?<!\S)@[^\s@]*[^\s@.,;:!?()[\]{}"'«»]/gu;

export function textParts(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(mentionPattern)) {
    if (match.index > last) {
      parts.push({ text: text.slice(last, match.index), mention: false });
    }
    parts.push({ text: match[0], mention: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    parts.push({ text: text.slice(last), mention: false });
  }
  return parts;
}

export type MessagePart =
  | { kind: "text" | "strong" | "code"; text: string }
  | { kind: "mention"; text: string; name: string };

export function messageParts(source: string): MessagePart[] {
  return inlineRuns(source).flatMap((run): MessagePart[] =>
    run.kind === "text"
      ? textParts(run.text).map(({ text, mention }) =>
          mention ? { kind: "mention", text, name: text.slice(1) } : { kind: "text", text },
        )
      : [run],
  );
}

export function plainText(source: string): string {
  return inlineRuns(source)
    .map((run) => run.text)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}
