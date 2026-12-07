import type { MessageKey } from "../i18n";
import { decodeJson, isRow } from "./wire";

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

export function ruleTarget(rule: ApprovalRule): string {
  return rule.pattern === "" ? rule.tool : `${rule.tool}(${rule.pattern})`;
}

export function ruleDecisionLook(rule: ApprovalRule): RuleDecisionLook {
  return decisionLooks[rule.decision];
}

export function parseSpendCost(json: string): number | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const spend = decoded.spend;
  if (!isRow(spend)) {
    return null;
  }
  const cost = spend.cost;
  return typeof cost === "number" && Number.isFinite(cost) && cost >= 0 ? cost : null;
}
