import type { MessageKey } from "../i18n";
import { CircleDashed, CirclePause, type IconGlyph, LoaderCircle, type Tone } from "../lib/ui";
import { isCapPause } from "../model/cap";
import type { Session, SessionStatus } from "../model/sessions";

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

const capReachedLook: StatusLook = {
  label: "status.capReached",
  tone: "warn",
  glyph: CirclePause,
};

export function sessionLook(session: Session): StatusLook {
  if (session.status === "paused" && isCapPause(session)) {
    return capReachedLook;
  }
  return statusLook[session.status];
}

export function statusIconTone(status: SessionStatus): Tone {
  const tone = statusLook[status].tone;
  return tone === "neutral" ? "di" : tone;
}
