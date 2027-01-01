import type { Language } from "../i18n";
import { type PluginCall, pluginCall } from "../verbs/call";
import { plainCount } from "./galleryText";
import { memoryPaths } from "./memoryPaths";
import { decodeJson, isRow, optionalCount } from "./wire";

export interface MemoryRecall {
  items: number | null;
  budgetTokens: number | null;
  usedTokens: number | null;
}

export type RecallSetting = "items" | "budget";

export const memoryRecallCall = pluginCall(memoryPaths.recall, {}, true);

export function parseMemoryRecall(json: string): MemoryRecall | null {
  const decoded = decodeJson(json);
  return isRow(decoded)
    ? {
        items: optionalCount(decoded, "items"),
        budgetTokens: optionalCount(decoded, "budgettokens"),
        usedTokens: optionalCount(decoded, "usedtokens"),
      }
    : null;
}

const typedFigure = /^(\d{1,3}(?:[\s.,]\d{3})+|\d+)\s*(?:jetons?|tokens?)?$/i;

export function parseTypedCount(typed: string): number | null {
  const figure = typedFigure.exec(typed.trim())?.[1];
  const count = figure === undefined ? 0 : Number(figure.replace(/[\s.,]/g, ""));
  return count > 0 ? count : null;
}

export function countText(count: number | null, language: Language): string {
  return count === null ? "" : plainCount(count, language);
}

export function budgetUse({ budgetTokens, usedTokens }: MemoryRecall): number | null {
  return budgetTokens === null || budgetTokens === 0 || usedTokens === null
    ? null
    : usedTokens / budgetTokens;
}

const recallParams: Record<RecallSetting, string> = { items: "items", budget: "budget-tokens" };

export function setRecallCall(setting: RecallSetting, count: number): PluginCall {
  return pluginCall(memoryPaths.recall, { [recallParams[setting]]: String(count) }, false);
}
