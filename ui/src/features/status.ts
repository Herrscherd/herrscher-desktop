import type { MessageKey } from "../i18n";
import { Circle, CircleDashed, CirclePause, type IconGlyph, type Tone } from "../lib/ui";
import { type CapKind, capKindOf } from "../model/cap";
import type { Session, SessionStatus } from "../model/sessions";

export interface StatusLook {
  label: MessageKey;
  tone: "ok" | "warn" | "neutral";
  glyph: IconGlyph;
}

export const statusLook: Record<SessionStatus, StatusLook> = {
  running: { label: "status.idle", tone: "neutral", glyph: Circle },
  paused: { label: "status.paused", tone: "warn", glyph: CirclePause },
  archived: { label: "status.archived", tone: "neutral", glyph: CircleDashed },
};

const capLooks: Record<CapKind, StatusLook> = {
  cost: { label: "status.capReached", tone: "warn", glyph: CirclePause },
  tokens: { label: "status.capReachedTokens", tone: "warn", glyph: CirclePause },
  cohort: { label: "status.capReachedCohort", tone: "warn", glyph: CirclePause },
};

export const capComposerLabel: Record<CapKind, MessageKey> = {
  cost: "composer.capPaused",
  tokens: "composer.capPausedTokens",
  cohort: "composer.capPausedCohort",
};

export function sessionLook(session: Session): StatusLook {
  const kind = capKindOf(session);
  return kind === null ? statusLook[session.status] : capLooks[kind];
}

export function statusIconTone(status: SessionStatus): Tone {
  const tone = statusLook[status].tone;
  return tone === "neutral" ? "di" : tone;
}
