import { describe, expect, it } from "vitest";
import type { CommandOutcome } from "../daemon";
import { translator } from "../i18n";
import { actionOutcome, type BlockToast, dismissToast, maxToasts, pushToast } from "./blockToasts";

const translate = translator("fr");

function toast(id: number): BlockToast {
  return { id, tone: "ok", text: `t${id}` };
}

describe("pushToast", () => {
  it("keeps at most the newest toasts", () => {
    let toasts: BlockToast[] = [];
    for (let id = 1; id <= maxToasts + 2; id += 1) {
      toasts = pushToast(toasts, toast(id));
    }
    expect(toasts).toHaveLength(maxToasts);
    expect(toasts[0]?.id).toBe(3);
    expect(toasts.at(-1)?.id).toBe(maxToasts + 2);
  });
});

describe("dismissToast", () => {
  it("removes only the toast with the given id", () => {
    expect(dismissToast([toast(1), toast(2)], 1).map((item) => item.id)).toEqual([2]);
  });
});

describe("actionOutcome", () => {
  it("shows the text of a done reply", () => {
    const outcome = {
      ok: true,
      reply: { kind: "done", text: "fait", notice: "", output: "" },
    } as CommandOutcome;
    expect(actionOutcome(outcome, "ok", translate)).toEqual({ tone: "ok", text: "fait" });
  });

  it("falls back to the notice, then to the default text, when the reply has no text", () => {
    const withNotice = {
      ok: true,
      reply: { kind: "done", text: "", notice: "rien à faire", output: "" },
    } as CommandOutcome;
    const bare = {
      ok: true,
      reply: { kind: "done", text: "", notice: "", output: "" },
    } as CommandOutcome;
    expect(actionOutcome(withNotice, "ok", translate)).toEqual({
      tone: "ok",
      text: "rien à faire",
    });
    expect(actionOutcome(bare, "ok", translate)).toEqual({ tone: "ok", text: "ok" });
  });

  it("turns a refusal into an error with its reason", () => {
    const outcome = {
      ok: true,
      reply: { kind: "refused", reason: "interdit", notice: "" },
    } as CommandOutcome;
    expect(actionOutcome(outcome, "ok", translate)).toEqual({ tone: "err", text: "interdit" });
  });

  it("turns a daemon failure into an error with its detail", () => {
    const outcome = {
      ok: false,
      failure: { code: "daemon_unreachable", detail: "hors ligne" },
    } as CommandOutcome;
    expect(actionOutcome(outcome, "ok", translate)).toEqual({ tone: "err", text: "hors ligne" });
  });

  it("gives the fallback text to a refusal or a failure without detail", () => {
    const refused = {
      ok: true,
      reply: { kind: "refused", reason: "", notice: "" },
    } as CommandOutcome;
    const failed = {
      ok: false,
      failure: { code: "daemon_unreachable", detail: "" },
    } as CommandOutcome;
    expect(actionOutcome(refused, "ok", translate)).toEqual({
      tone: "err",
      text: translate("daemon.noDetail"),
    });
    expect(actionOutcome(failed, "ok", translate)).toEqual({
      tone: "err",
      text: translate("daemon.noDetail"),
    });
  });
});
