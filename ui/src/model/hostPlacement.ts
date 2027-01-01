import { type PluginCall, pluginCall } from "../verbs/call";
import { oneOf } from "./health";
import type { FullPolicy, HostRow } from "./hosts";
import type { ProjectMark, ProjectRow } from "./projects";
import { decodeJson, isRow, text } from "./wire";

export const movePolicies = ["ask", "turn", "never"] as const;
export type MovePolicy = (typeof movePolicies)[number];

export interface HostPlacement {
  defaultHost: string;
  move: MovePolicy | null;
}

export interface ProjectHostRule {
  project: ProjectMark;
  host: string;
}

export const hostPlacementPath = ["host", "placement"] as const;

export const hostPlacementCall: PluginCall = pluginCall(hostPlacementPath, {}, true);

export function defaultHostCall(host: string): PluginCall {
  return pluginCall(hostPlacementPath, { "default-host": host }, false);
}

export function movePolicyCall(move: MovePolicy): PluginCall {
  return pluginCall(hostPlacementPath, { move }, false);
}

export function parseHostPlacement(json: string): HostPlacement | null {
  const row = decodeJson(json);
  return isRow(row)
    ? { defaultHost: text(row, "defaulthost"), move: oneOf(text(row, "move"), movePolicies) }
    : null;
}

export function projectHostRules(projects: readonly ProjectRow[]): ProjectHostRule[] {
  return projects.flatMap((project) => {
    const imposed = project.hosts?.[0];
    return imposed === undefined ? [] : [{ project, host: imposed }];
  });
}

export function projectsWithoutHost(projects: readonly ProjectRow[]): ProjectRow[] {
  return projects.filter((project) => project.hosts?.[0] === undefined);
}

export function sharedFullPolicy(remotes: readonly HostRow[]): FullPolicy | null {
  const [first, ...others] = remotes;
  if (first === undefined) {
    return "refuse";
  }
  return others.every((host) => host.whenFull === first.whenFull) ? first.whenFull : null;
}
