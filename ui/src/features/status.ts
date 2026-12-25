import type { MessageKey } from "../i18n";
import {
  ActiveDot,
  Circle,
  CircleAlert,
  CircleDashed,
  CirclePause,
  CircleQuestionMark,
  type IconGlyph,
  LoaderCircle,
} from "../lib/ui";
import { type CapKind, capKindOf } from "../model/cap";
import type { OverviewState } from "../model/overview";
import {
  type PreviousAgentStatus,
  type Session,
  type SessionStatus,
  type StatusTone,
  statusTone,
} from "../model/sessions";
import type { ThreadState } from "../model/threads";
import type { ToolAccess } from "../protocol/types";

export type ChipTone = "neutral" | "warn" | "info";

export interface StatusLook {
  label: MessageKey;
  short?: MessageKey;
  glyph: IconGlyph;
  spin?: boolean;
}

export interface SessionLook extends StatusLook {
  tone: ChipTone;
}

export const statusLook: Record<SessionStatus, StatusLook> = {
  running: { label: "status.active", glyph: ActiveDot },
  paused: { label: "status.paused", glyph: CirclePause },
  archived: { label: "status.archived", glyph: CircleDashed },
};

export const previousStatusLabel: Record<PreviousAgentStatus, MessageKey> = {
  replied: "subagents.previous.replied",
  interrupted: "subagents.previous.interrupted",
  open: "subagents.previous.open",
};

const capLooks: Record<CapKind, StatusLook> = {
  cost: { label: "status.capReached", short: "cap.badge", glyph: CirclePause },
  tokens: { label: "status.capReachedTokens", short: "cap.badge", glyph: CirclePause },
  cohort: { label: "status.capReachedCohort", short: "cap.badge", glyph: CirclePause },
};

const turnLook: StatusLook = {
  label: "status.running",
  glyph: LoaderCircle,
  spin: true,
};
const restLook: StatusLook = { label: "status.idle", glyph: Circle };
const unknownLook: StatusLook = { label: "status.unknown", glyph: CircleQuestionMark };
const awaitingLook: StatusLook = { label: "badge.awaiting", glyph: CircleAlert };

const chipTones: Record<StatusTone, ChipTone> = {
  info: "info",
  warn: "warn",
  di: "neutral",
};

export function chipToneOf(tone: StatusTone): ChipTone {
  return chipTones[tone];
}

export interface SessionSignals {
  turnRunning: boolean;
  awaiting: boolean;
  overview: OverviewState | null;
}

export const capComposerLabel: Record<CapKind, MessageKey> = {
  cost: "composer.capPaused",
  tokens: "composer.capPausedTokens",
  cohort: "composer.capPausedCohort",
};

function lookIn(look: StatusLook, tone: StatusTone): SessionLook {
  return { ...look, tone: chipToneOf(tone) };
}

export function sessionLook(session: Session, signals: SessionSignals): SessionLook {
  const kind = capKindOf(session);
  if (kind !== null) {
    return lookIn(capLooks[kind], statusTone("paused"));
  }
  if (session.status !== "running") {
    return lookIn(statusLook[session.status], statusTone(session.status));
  }
  if (signals.awaiting) {
    return lookIn(awaitingLook, "warn");
  }
  if (signals.turnRunning || signals.overview === "working") {
    return lookIn(turnLook, statusTone("running"));
  }
  if (signals.overview === "unknown") {
    return lookIn(unknownLook, "di");
  }
  return lookIn(restLook, "di");
}

export const threadWords: Record<ThreadState, MessageKey> = {
  working: "thread.working",
  awaiting: "thread.awaiting",
  paused: "thread.paused",
  ready: "thread.ready",
  done: "thread.done",
  archived: "thread.archived",
  unknown: "thread.unknown",
};

export const threadDotTones: Record<ThreadState, "info" | "warn" | "idle"> = {
  working: "info",
  awaiting: "warn",
  paused: "idle",
  ready: "idle",
  done: "idle",
  archived: "idle",
  unknown: "idle",
};

export const toolAccessWords: Record<ToolAccess, MessageKey> = {
  read_only: "toolAccess.readOnly",
  ask: "toolAccess.ask",
  accept_edits: "toolAccess.acceptEdits",
  allowlist: "toolAccess.allowlist",
  unrestricted: "toolAccess.unrestricted",
};

export const shortToolAccessWords: Record<ToolAccess, MessageKey> = {
  read_only: "toolAccess.short.readOnly",
  ask: "toolAccess.short.ask",
  accept_edits: "toolAccess.short.acceptEdits",
  allowlist: "toolAccess.short.allowlist",
  unrestricted: "toolAccess.short.unrestricted",
};

export const shortThreadWords: Record<ThreadState, MessageKey> = {
  ...threadWords,
  awaiting: "thread.awaitingShort",
};
