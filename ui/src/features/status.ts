import type { MessageKey } from "../i18n";
import { CircleDashed, CirclePause, type IconGlyph, LoaderCircle, type Tone } from "../lib/ui";
import type { SessionStatus } from "../model/sessions";

export interface StatusLook {
  label: MessageKey;
  tone: "ok" | "warn" | "neutral";
  glyph: IconGlyph;
}

export const statusLook: Record<SessionStatus, StatusLook> = {
  running: { label: "status.running", tone: "ok", glyph: LoaderCircle },
  paused: { label: "status.paused", tone: "warn", glyph: CirclePause },
  archived: { label: "status.archived", tone: "neutral", glyph: CircleDashed },
};

export function statusIconTone(status: SessionStatus): Tone {
  const tone = statusLook[status].tone;
  return tone === "neutral" ? "di" : tone;
}
