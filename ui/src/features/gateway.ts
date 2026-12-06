import { type IconGlyph, MessagesSquare, Radio, Send } from "../lib/ui";

const glyphs = new Map<string, IconGlyph>([
  ["discord", MessagesSquare],
  ["telegram", Send],
]);

export function gatewayGlyph(name: string): IconGlyph {
  return glyphs.get(name.toLowerCase()) ?? Radio;
}
