import { family, number } from "../verbs/declare";
import { countOf, rowsOf } from "./skillLibrary";
import { decodeJson, isRow, type Row, text } from "./wire";

export const usageDays = 7;

export interface SkillOpenings {
  name: string;
  openings: number;
  last: string;
  openTokens: number | null;
  byAgent: ReadonlyMap<string, number>;
}

export interface SkillUsage {
  partial: boolean;
  skills: SkillOpenings[];
  menuWithoutAgent: number | null;
}

function openingsOf(row: Row): SkillOpenings | null {
  const name = text(row, "name");
  return name === "" || typeof row.openings !== "number"
    ? null
    : {
        name,
        openings: row.openings,
        last: text(row, "last"),
        openTokens: countOf(row, "openTokens"),
        byAgent: new Map(
          rowsOf(row, "agents").map((tally) => [text(tally, "key"), countOf(tally, "count") ?? 0]),
        ),
      };
}

export function parseSkillUsage(json: string): SkillUsage | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const withoutAgent = rowsOf(decoded, "weights").find((row) => text(row, "agent") === "");
  return {
    partial: Array.isArray(decoded.unreadableDays) && decoded.unreadableDays.length > 0,
    skills: rowsOf(decoded, "skills")
      .map(openingsOf)
      .filter((skill) => skill !== null),
    menuWithoutAgent:
      withoutAgent !== undefined && typeof withoutAgent.menuTokens === "number"
        ? withoutAgent.menuTokens
        : null,
  };
}

export const skillUsageVerb = family("skill").read("usage", parseSkillUsage, {
  json: true,
  params: { days: number() },
});
