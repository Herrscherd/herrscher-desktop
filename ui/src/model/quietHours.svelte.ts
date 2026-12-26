import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { act, read } from "../verbs/call";
import { approveQuietWrite } from "../verbs/catalog";
import { family } from "../verbs/declare";
import { durationChoices, durationSeconds } from "./executionDefaults";
import type { Reading } from "./listing";
import { decodeJson, isRow } from "./wire";

export interface QuietWindow {
  from: string;
  to: string;
}

export interface QuietSettings {
  window: QuietWindow | null;
  active: boolean;
  remind: string;
  remindMin: string;
  remindMax: string;
}

export type QuietChange =
  | { kind: "window"; window: QuietWindow | null }
  | { kind: "remind"; remind: string };

export interface QuietRefusal {
  kind: QuietChange["kind"];
  failure: Failure;
}

export const defaultQuietWindow: QuietWindow = { from: "22:00", to: "08:00" };
export const neverRemind = "0s";
const remindPresets = ["1m0s", "2m0s", "5m0s", "10m0s", "15m0s", "30m0s"] as const;

function windowOf(from: string, to: string): QuietWindow | null {
  return from === "" || to === "" ? null : { from, to };
}

export function parseQuietSettings(text: string): QuietSettings | null {
  const decoded = decodeJson(text);
  if (!isRow(decoded)) {
    return null;
  }
  const {
    quiet_from: from,
    quiet_to: to,
    quiet_active: active,
    approval_remind: remind,
    approval_remind_min: remindMin,
    approval_remind_max: remindMax,
  } = decoded;
  if (
    typeof from !== "string" ||
    typeof to !== "string" ||
    typeof active !== "boolean" ||
    typeof remind !== "string" ||
    typeof remindMin !== "string" ||
    typeof remindMax !== "string"
  ) {
    return null;
  }
  return { window: windowOf(from, to), active, remind, remindMin, remindMax };
}

const approveQuietReadVerb = family("approve").read("quiet", parseQuietSettings, { json: true });

export function remindOptions({ remind, remindMin, remindMax }: QuietSettings): string[] {
  const choices = durationChoices(remindPresets, {
    current: remind,
    min: remindMin,
    max: remindMax,
  });
  return durationSeconds(remind) === 0 ? choices : [neverRemind, ...choices];
}

export class QuietSource {
  settings = $state.raw<QuietSettings | null>(null);
  unread = $state.raw<Failure | null>(null);
  refusal = $state.raw<QuietRefusal | null>(null);
  window = $state.raw<QuietWindow>(defaultQuietWindow);
  busy = $state(false);
  #generation = 0;

  async refresh(language: Language): Promise<void> {
    const generation = ++this.#generation;
    const reading: Reading<QuietSettings> = await read(approveQuietReadVerb, {}, language);
    if (generation !== this.#generation) {
      return;
    }
    if (reading.ok) {
      this.settings = reading.value;
      this.window = reading.value.window ?? this.window;
      this.unread = null;
      return;
    }
    this.unread = reading.failure;
  }

  enable(on: boolean, language: Language): Promise<void> {
    return this.change({ kind: "window", window: on ? this.window : null }, language);
  }

  async change(change: QuietChange, language: Language): Promise<void> {
    if (this.busy) {
      return;
    }
    this.busy = true;
    this.refusal = null;
    try {
      const failure = await act(approveQuietWrite, quietInput(change), language);
      this.refusal = failure === null ? null : { kind: change.kind, failure };
      await this.refresh(language);
    } finally {
      this.busy = false;
    }
  }
}

function quietInput(change: QuietChange): { from?: string; to?: string; remind?: string } {
  if (change.kind === "remind") {
    return { remind: change.remind };
  }
  return change.window === null ? { from: "off" } : { ...change.window };
}
