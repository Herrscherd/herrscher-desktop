import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { act } from "../verbs/call";
import { configSet } from "../verbs/catalog";

export function setProviderEnabled(
  vendor: string,
  enabled: boolean,
  language: Language,
): Promise<Failure | null> {
  return act(configSet, { key: `backends.${vendor}.enabled`, value: String(enabled) }, language);
}
