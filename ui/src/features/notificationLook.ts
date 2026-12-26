import {
  BellRing,
  CircleCheck,
  CircleX,
  Cpu,
  GitMerge,
  Shield,
  Sparkles,
  TriangleAlert,
} from "../lib/ui";
import type { NoticeLook } from "../lib/ui/noticeTone";
import type { AlertTone, Notification } from "../model/notifications";

const alertLooks: Record<AlertTone, NoticeLook> = {
  info: { glyph: BellRing, tone: "neutral", ink: "agent" },
  warn: { glyph: TriangleAlert, tone: "warn", ink: "warn" },
  err: { glyph: TriangleAlert, tone: "err", ink: "ci-failed" },
};

const failedTurn: NoticeLook = { glyph: CircleX, tone: "err", ink: "ci-failed" };

const looks: Record<Exclude<Notification["kind"], "alert">, NoticeLook> = {
  approval: { glyph: Shield, tone: "warn", ink: "warn" },
  checksRed: { glyph: CircleX, tone: "err", ink: "ci-failed" },
  turnFinished: { glyph: CircleCheck, tone: "ok", ink: "sage" },
  pullRequestMerged: { glyph: GitMerge, tone: "neutral", ink: "agent" },
  processKilled: { glyph: Cpu, tone: "neutral", ink: "warn" },
  skillPending: { glyph: Sparkles, tone: "agent", ink: "agent-soft" },
};

export function notificationLook(item: Notification): NoticeLook {
  if (item.kind === "alert") {
    return alertLooks[item.tone];
  }
  return item.kind === "turnFinished" && item.failed ? failedTurn : looks[item.kind];
}
