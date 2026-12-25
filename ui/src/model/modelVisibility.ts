import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { act } from "../verbs/call";
import { envSet } from "../verbs/catalog";
import { loadVariable } from "./envValues";
import type { Reading } from "./listing";
import type { CatalogModel } from "./models";

const hiddenModelsVariable = "HERRSCHER_MODELS_HIDDEN";

export type ModelVisibility = "shown" | "hidden" | "withheld";

export function parseHiddenModels(value: string): string[] {
  return value
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id !== "");
}

export async function loadHiddenModels(
  language: Language,
): Promise<Reading<readonly string[] | null>> {
  const variable = await loadVariable(hiddenModelsVariable, language);
  if (variable.ok) {
    return { ok: true, value: parseHiddenModels(variable.value) };
  }
  return variable.failure.code === "command_refused" ? { ok: true, value: null } : variable;
}

export function modelVisibility(
  model: CatalogModel,
  listed: readonly string[] | null,
): ModelVisibility {
  if (model.hiddenBy === "vendor") {
    return "withheld";
  }
  const chosenHidden = listed === null ? model.hiddenBy === "user" : listed.includes(model.id);
  return chosenHidden ? "hidden" : "shown";
}

export function awaitsRestart(
  model: CatalogModel,
  listed: readonly string[] | null,
): boolean {
  return (model.hiddenBy === null) !== (modelVisibility(model, listed) === "shown");
}

export async function setModelHidden(
  id: string,
  hidden: boolean,
  language: Language,
): Promise<Failure | null> {
  const listed = await loadHiddenModels(language);
  if (!listed.ok) {
    return listed.failure;
  }
  const others = (listed.value ?? []).filter((known) => known !== id);
  const next = hidden ? [...others, id] : others;
  return act(envSet, { key: hiddenModelsVariable, value: next.join(",") }, language);
}
