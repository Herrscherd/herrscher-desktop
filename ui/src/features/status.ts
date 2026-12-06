import type { MessageKey } from "../i18n";
import {
  ActiveDot,
  Circle,
  CircleDashed,
  CirclePause,
  type IconGlyph,
  LoaderCircle,
  type Tone,
} from "../lib/ui";
import { type CapKind, capKindOf } from "../model/cap";
import type { Session, SessionStatus } from "../model/sessions";

export interface StatusLook {
  label: MessageKey;
  tone: "ok" | "warn" | "neutral" | "info";
  glyph: IconGlyph;
  spin?: boolean;
}

export const statusLook: Record<SessionStatus, StatusLook> = {
  running: { label: "status.active", tone: "neutral", glyph: ActiveDot },
  paused: { label: "status.paused", tone: "warn", glyph: CirclePause },
  archived: { label: "status.archived", tone: "neutral", glyph: CircleDashed },
};

const capLooks: Record<CapKind, StatusLook> = {
  cost: { label: "status.capReached", tone: "warn", glyph: CirclePause },
  tokens: { label: "status.capReachedTokens", tone: "warn", glyph: CirclePause },
  cohort: { label: "status.capReachedCohort", tone: "warn", glyph: CirclePause },
};

const turnLook: StatusLook = {
  label: "status.running",
  tone: "info",
  glyph: LoaderCircle,
  spin: true,
};
const restLook: StatusLook = { label: "status.idle", tone: "neutral", glyph: Circle };

export const capComposerLabel: Record<CapKind, MessageKey> = {
  cost: "composer.capPaused",
  tokens: "composer.capPausedTokens",
  cohort: "composer.capPausedCohort",
};

export function sessionLook(session: Session, turnRunning: boolean): StatusLook {
  const kind = capKindOf(session);
  if (kind !== null) {
    return capLooks[kind];
  }
  if (session.status !== "running") {
    return statusLook[session.status];
  }
  return turnRunning ? turnLook : restLook;
}

export function statusIconTone(status: SessionStatus): Tone {
  const tone = statusLook[status].tone;
  return tone === "neutral" ? "di" : tone;
}
