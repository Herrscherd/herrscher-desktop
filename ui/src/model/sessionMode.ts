import type { Failure } from "../daemon";
import type { Language, Translate } from "../i18n";
import { act, read } from "../verbs/call";
import { sessionSetMode } from "../verbs/catalog";
import { session } from "../verbs/families";
import type { Reading } from "./listing";
import { type ApprovalMode, approvalModeOf, approvalModes } from "./newSession";

const sessionModeVerb = session.read("get-mode", (reply) => approvalModeOf(reply.trim()), {
  json: false,
});

export interface ApprovalOption {
  value: ApprovalMode;
  label: string;
  short: string;
}

export function approvalOptions(t: Translate): ApprovalOption[] {
  return approvalModes.map((mode) => {
    const label = t(`newSession.approval.${mode}`);
    return {
      value: mode,
      label,
      short: mode === "accept-edits" ? t("newSession.approval.short.accept-edits") : label,
    };
  });
}

export function loadSessionMode(name: string, language: Language): Promise<Reading<ApprovalMode>> {
  return read(sessionModeVerb, { name }, language);
}

export function setSessionMode(
  name: string,
  mode: string,
  language: Language,
): Promise<Failure | null> {
  return act(sessionSetMode, { name, mode: approvalModeOf(mode) }, language);
}
