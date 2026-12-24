import type { MessageKey, MessageParams } from "../i18n";
import { callOf, type VerbCall } from "../verbs/call";
import { approveRule } from "../verbs/catalog";
import { family, text as textParam } from "../verbs/declare";
import { decodeJson, isRow, positiveNumber, textList } from "./wire";

export type RuleDecision = "allow" | "ask" | "deny";

export interface ApprovalRule {
  decision: RuleDecision;
  tool: string;
  pattern: string;
}

export type RuleTone = "ok" | "warn" | "err";

export interface RuleDecisionLook {
  key: MessageKey;
  tone: RuleTone;
}

const decisions: readonly RuleDecision[] = ["allow", "ask", "deny"];

const decisionLooks: Record<RuleDecision, RuleDecisionLook> = {
  allow: { key: "approvals.action.allow", tone: "ok" },
  ask: { key: "approvals.action.ask", tone: "warn" },
  deny: { key: "approvals.action.deny", tone: "err" },
};

export const approvalRuleCommand =
  'herrscher approve rule --rule="<allow|ask|deny> <Outil>(<motif>)"';

export function parseApprovalRule(spec: string): ApprovalRule | null {
  const trimmed = spec.trim();
  const separator = trimmed.indexOf(" ");
  if (separator < 0) {
    return null;
  }
  const decision = decisions.find((word) => word === trimmed.slice(0, separator));
  if (decision === undefined) {
    return null;
  }
  const body = trimmed.slice(separator + 1).trim();
  const open = body.indexOf("(");
  if (open < 0) {
    return body === "" ? null : { decision, tool: body, pattern: "" };
  }
  if (!body.endsWith(")")) {
    return null;
  }
  const tool = body.slice(0, open).trim();
  return tool === "" ? null : { decision, tool, pattern: body.slice(open + 1, -1) };
}

export interface ApprovalRecord {
  rule: ApprovalRule;
  origin: string;
  date: string;
}

function parseApprovalRecord(value: unknown): ApprovalRecord | null {
  if (!isRow(value) || typeof value.rule !== "string") {
    return null;
  }
  const rule = parseApprovalRule(value.rule);
  if (rule === null || typeof value.origin !== "string" || typeof value.date !== "string") {
    return null;
  }
  return { rule, origin: value.origin, date: value.date };
}

export function parseApprovalRules(json: string): ApprovalRecord[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const records: ApprovalRecord[] = [];
  for (const value of decoded) {
    const record = parseApprovalRecord(value);
    if (record === null) {
      return null;
    }
    records.push(record);
  }
  return records;
}

const originKeys = new Map<string, MessageKey>([
  ["default", "approvals.origin.default"],
  ["agreement", "approvals.origin.agreement"],
  ["manual", "approvals.origin.manual"],
  ["session", "approvals.origin.session"],
  ["locked", "approvals.origin.locked"],
]);

export function ruleOriginKey(origin: string): MessageKey | null {
  return originKeys.get(origin) ?? null;
}

export type RuleScope = { kind: "all" } | { kind: "session"; name: string };

export interface ScopedRule extends ApprovalRecord {
  scope: RuleScope;
}

export function scopeGlobalRules(records: readonly ApprovalRecord[]): ScopedRule[] {
  return records.map((record) => ({ ...record, scope: { kind: "all" } }));
}

export function scopeSessionRules(name: string, records: readonly ApprovalRecord[]): ScopedRule[] {
  return records.map((record) => ({ ...record, scope: { kind: "session", name } }));
}

export function orderRulesByDecision<T extends { rule: ApprovalRule }>(rules: readonly T[]): T[] {
  return [...rules].sort(
    (left, right) => decisions.indexOf(left.rule.decision) - decisions.indexOf(right.rule.decision),
  );
}

export function ruleRemovalCall({ rule, scope }: ScopedRule): VerbCall {
  return callOf(approveRule, {
    rm: `${rule.decision} ${ruleTarget(rule)}`,
    session: scope.kind === "all" ? undefined : scope.name,
  });
}

export function ruleTarget(rule: ApprovalRule): string {
  return rule.pattern === "" ? rule.tool : `${rule.tool}(${rule.pattern})`;
}

export function ruleTargetSegments(rule: ApprovalRule): string[] {
  return ruleTarget(rule).split(/(?<=[/.])/);
}

export function ruleDecisionLook(rule: ApprovalRule): RuleDecisionLook {
  return decisionLooks[rule.decision];
}

export interface SpendReport {
  cost: number;
  ledgerTruncated: boolean;
  transcriptsPending: boolean;
  pricesMissing: boolean;
  unreadable: number;
  unpriced: string[];
}

export interface SpendGap {
  key: MessageKey;
  params: MessageParams;
}

export function parseSpendReport(json: string): SpendReport | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const spend = decoded.spend;
  if (!isRow(spend)) {
    return null;
  }
  const cost = spend.cost;
  if (typeof cost !== "number" || !Number.isFinite(cost) || cost < 0) {
    return null;
  }
  return {
    cost,
    ledgerTruncated: decoded.ledgerTruncated === true,
    transcriptsPending: decoded.transcriptsPending === true,
    pricesMissing: decoded.pricesMissing === true,
    unreadable: positiveNumber(decoded, "unreadable"),
    unpriced: textList(spend, "unpriced"),
  };
}

export function spendGaps(report: SpendReport): SpendGap[] {
  const gaps: SpendGap[] = [];
  if (report.ledgerTruncated) {
    gaps.push({ key: "approvals.spend.gap.ledgerTruncated", params: {} });
  }
  if (report.transcriptsPending) {
    gaps.push({ key: "approvals.spend.gap.transcriptsPending", params: {} });
  }
  if (report.pricesMissing) {
    gaps.push({ key: "approvals.spend.gap.pricesMissing", params: {} });
  }
  if (report.unreadable > 0) {
    gaps.push({ key: "approvals.spend.gap.unreadable", params: {} });
  }
  if (report.unpriced.length > 0) {
    gaps.push({
      key: "approvals.spend.gap.unpriced",
      params: { models: report.unpriced.join(", ") },
    });
  }
  return gaps;
}

export interface ProjectSpend {
  project: string;
  cost: number;
}

export interface MonthSpend {
  cost: number;
  projects: ProjectSpend[];
}

export interface ProjectShare {
  project: string;
  cost: number;
  percent: number;
}

function parseProjectSpend(value: unknown): ProjectSpend | null {
  if (!isRow(value) || typeof value.project !== "string") {
    return null;
  }
  const cost = value.cost;
  return typeof cost === "number" && Number.isFinite(cost) && cost >= 0
    ? { project: value.project, cost }
    : null;
}

export function parseMonthSpend(json: string): MonthSpend | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !isRow(decoded.spend)) {
    return null;
  }
  const { cost, projects = [] } = decoded.spend;
  if (typeof cost !== "number" || !Number.isFinite(cost) || cost < 0 || !Array.isArray(projects)) {
    return null;
  }
  const parsed: ProjectSpend[] = [];
  for (const value of projects) {
    const project = parseProjectSpend(value);
    if (project === null) {
      return null;
    }
    parsed.push(project);
  }
  return { cost, projects: parsed };
}

export function projectShares(spend: MonthSpend): ProjectShare[] {
  const projects = spend.projects
    .filter((project) => project.cost > 0)
    .sort((left, right) => right.cost - left.cost);
  const total = projects.reduce((sum, project) => sum + project.cost, 0);
  if (total === 0) {
    return [];
  }
  const exact = projects.map((project) => (project.cost / total) * 100);
  const percents = exact.map((share) => Math.floor(share));
  settleToHundred(percents, exact);
  liftToOnePoint(percents, exact);
  return projects.map((project, index) => ({
    project: project.project,
    cost: project.cost,
    percent: percents[index] ?? 0,
  }));
}

function settleToHundred(percents: number[], exact: number[]): void {
  let surplus = 100 - percents.reduce((sum, percent) => sum + percent, 0);
  const byRemainder = exact
    .map((_, index) => index)
    .sort((left, right) => fraction(exact[right] ?? 0) - fraction(exact[left] ?? 0));
  for (let step = 0; surplus > 0; step += 1) {
    const index = byRemainder[step % byRemainder.length] ?? 0;
    percents[index] = (percents[index] ?? 0) + 1;
    surplus -= 1;
  }
}

function liftToOnePoint(percents: number[], exact: number[]): void {
  exact.forEach((share, index) => {
    if (share <= 0 || (percents[index] ?? 0) > 0) {
      return;
    }
    const donor = percents.indexOf(Math.max(...percents));
    if ((percents[donor] ?? 0) <= 1) {
      return;
    }
    percents[donor] = (percents[donor] ?? 0) - 1;
    percents[index] = 1;
  });
}

function fraction(value: number): number {
  return value - Math.floor(value);
}

const usageFamily = family("usage");

export const approveRulesVerb = family("approve").read("rules", parseApprovalRules, {
  json: true,
  params: { session: textParam() },
});

export const spendLastDayVerb = usageFamily.read("", parseSpendReport, {
  params: { range: textParam(true) },
});

export const spendMonthVerb = usageFamily.read("", parseMonthSpend, {
  params: { range: textParam(true) },
});
