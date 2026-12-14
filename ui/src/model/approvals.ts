import type { MessageKey, MessageParams } from "../i18n";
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

export function parseApprovalRules(json: string): ApprovalRule[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const rules: ApprovalRule[] = [];
  for (const value of decoded) {
    if (typeof value !== "string") {
      return null;
    }
    const rule = parseApprovalRule(value);
    if (rule === null) {
      return null;
    }
    rules.push(rule);
  }
  return rules;
}

export type RuleScope = { kind: "all" } | { kind: "session"; name: string };

export interface ScopedRule {
  rule: ApprovalRule;
  scope: RuleScope;
}

export function scopeGlobalRules(rules: readonly ApprovalRule[]): ScopedRule[] {
  return rules.map((rule) => ({ rule, scope: { kind: "all" } }));
}

export function scopeSessionRules(name: string, rules: readonly ApprovalRule[]): ScopedRule[] {
  return rules.map((rule) => ({ rule, scope: { kind: "session", name } }));
}

export function ruleRemovalArgv({ rule, scope }: ScopedRule): string[] {
  const argv = ["approve", "rule", `--rm=${rule.decision} ${ruleTarget(rule)}`];
  return scope.kind === "all" ? argv : [...argv, `--session=${scope.name}`];
}

export function ruleTarget(rule: ApprovalRule): string {
  return rule.pattern === "" ? rule.tool : `${rule.tool}(${rule.pattern})`;
}

const zeroWidthSpace = "​";

export function ruleTargetBreakable(rule: ApprovalRule): string {
  return ruleTarget(rule).replace(/[/.]/g, (separator) => `${separator}${zeroWidthSpace}`);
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
