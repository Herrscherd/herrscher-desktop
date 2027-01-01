import { type PluginCall, pluginCall } from "../verbs/call";
import { bytesPerGibibyte } from "./format";
import { oneOf } from "./health";
import { isRow, parseAll, type Row, text } from "./wire";

export const killedToolPolicies = ["warn", "retry"] as const;
export type KilledToolPolicy = (typeof killedToolPolicies)[number];

export interface ProjectToolMemory {
  project: string;
  memoryBytes: number;
}

export interface HostLimits {
  toolMemoryBytes: number | null;
  projects: ProjectToolMemory[];
  oneHeavyTool: boolean;
  onKilled: KilledToolPolicy | null;
}

export type HostLimitChange =
  | { limit: "toolMemory"; bytes: number }
  | { limit: "oneHeavyTool"; on: boolean }
  | { limit: "onKilled"; policy: KilledToolPolicy };

export const hostLimitsPath = ["host", "limits"] as const;

const typedMemory = /^(\d+(?:[.,]\d+)?)\s*(?:g|go|gb|gib)?$/i;

function positiveBytes(row: Row, key: string): number | null {
  const value = row[key];
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function projectMemoryOf(row: Row): ProjectToolMemory | null {
  const project = text(row, "project");
  const memoryBytes = positiveBytes(row, "memorybytes");
  return project === "" || memoryBytes === null ? null : { project, memoryBytes };
}

export function hostLimitsOf(host: Row): HostLimits | null {
  const limits = host.limits;
  return isRow(limits)
    ? {
        toolMemoryBytes: positiveBytes(limits, "toolmemorybytes"),
        projects: parseAll(limits.projects, projectMemoryOf) ?? [],
        oneHeavyTool: limits.oneheavytool === true,
        onKilled: oneOf(text(limits, "onkilled"), killedToolPolicies),
      }
    : null;
}

export function parseTypedMemory(typed: string): number | null {
  const figure = typedMemory.exec(typed.trim())?.[1];
  const gibibytes = figure === undefined ? 0 : Number(figure.replace(",", "."));
  return gibibytes > 0 ? Math.round(gibibytes * bytesPerGibibyte) : null;
}

function limitParams(change: HostLimitChange): Record<string, string> {
  switch (change.limit) {
    case "toolMemory":
      return { "tool-memory": String(change.bytes) };
    case "oneHeavyTool":
      return { "one-heavy-tool": String(change.on) };
    case "onKilled":
      return { "on-killed": change.policy };
  }
}

export function hostLimitCall(name: string, change: HostLimitChange): PluginCall {
  return pluginCall(hostLimitsPath, { name, ...limitParams(change) }, false);
}
