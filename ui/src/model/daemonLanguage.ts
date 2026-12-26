import type { MessageKey } from "../i18n";

export const daemonLanguages = [
  { value: "auto", label: "general.language.auto" },
  { value: "fr", label: "general.language.fr" },
  { value: "en", label: "general.language.en" },
] as const satisfies readonly { value: string; label: MessageKey }[];

export type DaemonLanguage = (typeof daemonLanguages)[number]["value"];

export function daemonLanguageOf(value: string): DaemonLanguage | null {
  return daemonLanguages.find((entry) => entry.value === value)?.value ?? null;
}
