import type { IconGlyph } from "./icons";
import type { Tone } from "./tone";

export type NoticeTone = "neutral" | "warn" | "err" | "ok" | "agent";

export interface NoticeLook {
  glyph: IconGlyph;
  tone: NoticeTone;
  ink: Tone;
}
