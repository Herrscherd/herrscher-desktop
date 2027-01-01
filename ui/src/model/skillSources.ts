import type { MessageKey } from "../i18n";
import { family, flag, text as textParam } from "../verbs/declare";
import { oneOf } from "./health";
import { countOf, rowsOf } from "./skillLibrary";
import { decodeJson, decodeRows, isRow, type Row, text, textList } from "./wire";

export interface FoundSkill {
  name: string;
  root: string;
  project: string;
  state: string;
  shipped: boolean;
  reason: string;
}

const foundStateKeys = {
  absent: "skills.found.state.absent",
  same: "skills.found.state.same",
  older: "skills.found.state.older",
  diverged: "skills.found.state.diverged",
  taken: "skills.found.state.taken",
  unreadable: "skills.found.state.unreadable",
} as const satisfies Record<string, MessageKey>;

export function foundStateKey(state: string): MessageKey {
  const known = oneOf(state, Object.keys(foundStateKeys) as (keyof typeof foundStateKeys)[]);
  return known === null ? "skills.state.unknown" : foundStateKeys[known];
}

const absentState = "absent";

function foundSkillOf(row: Row): FoundSkill | null {
  const name = text(row, "name");
  return name === ""
    ? null
    : {
        name,
        root: text(row, "root"),
        project: text(row, "project"),
        state: text(row, "state"),
        shipped: row.shipped === true,
        reason: text(row, "reason"),
      };
}

export function parseFoundSkills(json: string): FoundSkill[] | null {
  return json.trim() === "null" ? [] : decodeRows(json, foundSkillOf);
}

export function isMissingFromLibrary({ state }: FoundSkill): boolean {
  return state === absentState;
}

export interface SkillRepo {
  id: string;
  origin: string;
  ref: string;
  path: string;
  owner: string;
  checked: string;
  problem: string;
}

function skillRepoOf(row: Row): SkillRepo | null {
  const id = countOf(row, "id");
  const origin = text(row, "origin");
  return origin === ""
    ? null
    : {
        id: id === null ? "" : String(id),
        origin,
        ref: text(row, "ref"),
        path: text(row, "path"),
        owner: text(row, "owner"),
        checked: text(row, "checked"),
        problem: text(row, "error_text") || text(row, "error"),
      };
}

export function parseSkillRepos(json: string): SkillRepo[] | null {
  const decoded = decodeJson(json);
  if (decoded === null) {
    return json.trim() === "null" ? [] : null;
  }
  return Array.isArray(decoded) && decoded.every(isRow)
    ? decoded.map(skillRepoOf).filter((repo) => repo !== null)
    : null;
}

export const repoOutcomes = [
  "created",
  "adopted",
  "announced",
  "proposed",
  "unchanged",
  "collisions",
  "missing",
] as const;
export type RepoOutcome = (typeof repoOutcomes)[number];

export interface RepoRefusal {
  name: string;
  reason: string;
}

export interface SkillRepoReport {
  repo: SkillRepo;
  outcomes: { outcome: RepoOutcome; names: string[] }[];
  refused: RepoRefusal[];
  warned: RepoRefusal[];
}

function refusalOf(row: Row): RepoRefusal {
  return { name: text(row, "name"), reason: text(row, "reason") };
}

function repoReportOf(row: Row): SkillRepoReport | null {
  const repo = skillRepoOf(row);
  return repo === null
    ? null
    : {
        repo,
        outcomes: repoOutcomes
          .map((outcome) => ({ outcome, names: textList(row, outcome) }))
          .filter(({ names }) => names.length > 0),
        refused: rowsOf(row, "refused").map(refusalOf),
        warned: rowsOf(row, "warned").map(refusalOf),
      };
}

export function parseRepoReports(json: string): SkillRepoReport[] | null {
  const decoded = decodeJson(json);
  const rows = Array.isArray(decoded) ? decoded : [decoded];
  if (!rows.every(isRow)) {
    return null;
  }
  const reports = rows.map(repoReportOf).filter((report) => report !== null);
  return reports.length === rows.length ? reports : null;
}

export function carriesSecret(origin: string): boolean {
  const query = /[?#]/.test(origin);
  const scheme = origin.indexOf("://");
  const authority = (scheme === -1 ? origin : origin.slice(scheme + 3)).split("/")[0] ?? "";
  const at = authority.lastIndexOf("@");
  const account = scheme === -1 || at === -1 ? "" : authority.slice(0, at);
  return query || account.includes(":") || (account !== "" && origin.startsWith("http"));
}

export function shownOrigin(origin: string): string {
  const bare = origin.replace(/[?#].*$/, "");
  const scheme = bare.indexOf("://");
  if (scheme === -1) {
    return bare;
  }
  const rest = bare.slice(scheme + 3);
  const slash = rest.indexOf("/");
  const authority = slash === -1 ? rest : rest.slice(0, slash);
  const host = authority.slice(authority.lastIndexOf("@") + 1);
  return `${bare.slice(0, scheme + 3)}${host}${slash === -1 ? "" : rest.slice(slash)}`;
}

export const projectionModes = ["native", "relayed"] as const;
export type ProjectionMode = (typeof projectionModes)[number];

export interface SkillProjection {
  provider: string;
  name: string;
  initials: string;
  color: string;
  mode: ProjectionMode;
}

function projectionOf(row: Row): SkillProjection | null {
  const provider = text(row, "provider");
  const mode = oneOf(text(row, "mode"), projectionModes);
  const name = text(row, "name") || provider;
  return provider === "" || mode === null
    ? null
    : {
        provider,
        name,
        mode,
        initials: text(row, "initials") || name.slice(0, 1).toUpperCase(),
        color: text(row, "color"),
      };
}

export function parseProjections(json: string): SkillProjection[] | null {
  return decodeRows(json, projectionOf);
}

const skill = family("skill");
const repo = skill.with({ segment: "repo", json: true });

export const skillFoundVerb = skill.read("import", parseFoundSkills, { json: true });
export const skillRepoListVerb = repo.read("list", parseSkillRepos);
export const skillRepoFollowVerb = repo.read("follow", parseRepoReports, {
  params: { ref: textParam(), path: textParam(), owner: textParam(), yes: flag() },
  operands: ["origin"] as const,
});
export const skillRepoCheckVerb = repo.read("check", parseRepoReports, {
  params: { yes: flag() },
  operands: ["id"] as const,
});
