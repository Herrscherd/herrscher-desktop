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
