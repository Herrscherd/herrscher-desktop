import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import type { TurnSummary } from "./eventFrame";
import type { ChecksRed, Notification, ProcessKilled, TurnFinished } from "./notifications";
import { notificationBody, notificationTime, notificationTitle } from "./notificationText";

const t = translator("fr");
const now = new Date(2026, 11, 7, 15, 0).getTime();
const minute = 60_000;
const noted = { key: "k", session: "fix-auth", at: now };

const red: ChecksRed = {
  ...noted,
  kind: "checksRed",
  number: "286",
  check: "retry_backoff",
  failed: 1,
  total: 412,
};

const killed: ProcessKilled = {
  ...noted,
  kind: "processKilled",
  command: "cargo nextest",
  host: "vps",
  limitBytes: 4 * 1024 ** 3,
};

function turn(summary: TurnSummary | null): TurnFinished {
  return { ...noted, kind: "turnFinished", failed: false, summary };
}

function bodyOf(item: Notification) {
  return notificationBody(item, "fr", t);
}

describe("the body of a notification", () => {
  it.each<[string, Notification, string]>([
    ["every detail", red, "`retry_backoff` échoue, 1 vérification sur 412"],
    ["no count", { ...red, failed: null }, "`retry_backoff` échoue"],
    ["no total", { ...red, total: null }, "`retry_backoff` échoue"],
    ["only a count", { ...red, check: "", failed: 3 }, "3 vérifications sur 412"],
    ["only a single failure", { ...red, check: "", failed: 1 }, "1 vérification sur 412"],
    ["nothing", { ...red, check: "", failed: null }, "Des vérifications échouent"],
  ])("tells red checks with %s", (_, item, text) => {
    expect(bodyOf(item)).toBe(text);
  });

  it("sums up a turn with what the daemon counted, and says nothing without a summary", () => {
    const summary: TurnSummary = {
      files: 6,
      tests: "passed",
      durationMs: 7 * minute,
      readyToPush: true,
    };
    expect(bodyOf(turn(summary))).toBe("6 fichiers, tests verts, 7 min de travail");
    expect(bodyOf(turn({ ...summary, files: 1, tests: null, durationMs: null }))).toBe("1 fichier");
    expect(bodyOf(turn(null))).toBe("");
  });

  it("names the process and the host of a memory ceiling, or the session without them", () => {
    expect(bodyOf(killed)).toMatch(/^`cargo nextest` a atteint 4.Go sur vps$/);
    expect(bodyOf({ ...killed, command: "", host: "", limitBytes: null })).toBe(
      "La session a atteint son plafond de mémoire",
    );
  });
});

describe("the title of a finished turn", () => {
  it("says it is ready to push only when the daemon says so", () => {
    const summary: TurnSummary = { files: 6, tests: null, durationMs: null, readyToPush: true };
    expect(notificationTitle(turn(summary), t)).toBe("Tour terminé, prêt à pousser");
    expect(notificationTitle(turn({ ...summary, readyToPush: false }), t)).toBe("Tour terminé");
  });
});

describe("the time of a notification", () => {
  it("counts the minutes of the last hour and gives the clock earlier in the day", () => {
    const at = (instant: number) => notificationTime({ ...red, at: instant }, now, "fr", t);
    expect(at(now - 12 * minute)).toBe("12 min");
    expect(at(new Date(2026, 11, 7, 9, 5).getTime())).toBe("09:05");
  });
});
