import type { Translate } from "../i18n";
import { text } from "../verbs/declare";
import { sessions } from "../verbs/families";
import { type ApprovalMode, approvalModes } from "./newSession";

export const settingsOnlyModes = ["strict", "smart"] as const;

export type SessionMode = ApprovalMode | (typeof settingsOnlyModes)[number];

const knownModes: readonly SessionMode[] = [...approvalModes, ...settingsOnlyModes];

export function sessionModeOf(word: string): SessionMode | null {
  return knownModes.find((mode) => mode === word.trim()) ?? null;
}

export function offeredModes(current: SessionMode): readonly SessionMode[] {
  return knownModes.filter(
    (mode) => mode === current || approvalModes.some((offered) => offered === mode),
  );
}

export interface ModeOption {
  value: SessionMode;
  label: string;
  short: string;
}

export function modeOptions(modes: readonly SessionMode[], t: Translate): ModeOption[] {
  return modes.map((mode) => {
    const label = t(`newSession.approval.${mode}`);
    return {
      value: mode,
      label,
      short: mode === "accept-edits" ? t("newSession.approval.short.accept-edits") : label,
    };
  });
}

export const sessionGetModeVerb = sessions.read("get-mode", sessionModeOf, {
  params: { name: text(true) },
  json: false,
});
