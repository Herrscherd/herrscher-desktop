import type { CommandOutcome } from "../daemon";
import type { Translate } from "../i18n";
import { detailOrNoDetail, failureDetail } from "./failure";

export type ToastTone = "ok" | "err";

export interface BlockToast {
  id: number;
  tone: ToastTone;
  text: string;
}

export const maxToasts = 4;

export function pushToast(toasts: readonly BlockToast[], next: BlockToast): BlockToast[] {
  return [...toasts, next].slice(-maxToasts);
}

export function dismissToast(toasts: readonly BlockToast[], id: number): BlockToast[] {
  return toasts.filter((toast) => toast.id !== id);
}

export function actionOutcome(
  outcome: CommandOutcome,
  doneFallback: string,
  translate: Translate,
): { tone: ToastTone; text: string } {
  if (!outcome.ok) {
    return { tone: "err", text: failureDetail(outcome.failure, translate) };
  }
  if (outcome.reply.kind === "refused") {
    return { tone: "err", text: detailOrNoDetail(outcome.reply.reason, translate) };
  }
  const { text, notice } = outcome.reply;
  return { tone: "ok", text: firstFilled(text, notice ?? "", doneFallback) };
}

function firstFilled(...candidates: string[]): string {
  return candidates.find((candidate) => candidate !== "") ?? "";
}
