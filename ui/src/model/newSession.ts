import { callOf, type VerbCall } from "../verbs/call";
import { sessionCreate } from "../verbs/catalog";
import { parseAmountInput } from "./format";
import { localHostName } from "./hosts";
import type { AccountLimits } from "./providers";
import type { Session } from "./sessions";
import type { VendorNames } from "./vendors";

function orAbsent(value: string): string | undefined {
  return value === "" ? undefined : value;
}

export const approvalModes = ["ask", "accept-edits", "plan", "auto", "bypass"] as const;
export type ApprovalMode = (typeof approvalModes)[number];

export function approvalModeOf(value: string): ApprovalMode {
  return approvalModes.find((mode) => mode === value) ?? "ask";
}

export interface ModelChoice {
  id: string;
  vendor: string;
  effort: string;
}

export interface SessionDraft {
  prompt: string;
  project: string;
  base: string;
  branch: string;
  agent: string;
  model: ModelChoice | null;
  account: string;
  approvals: ApprovalMode;
  costCap: string;
  shared: boolean;
  host: string;
  gateways: string[];
}

const maxNameLength = 40;
const fallbackName = "session";

function slugOf(prompt: string): string {
  const words = prompt
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== "");
  let slug = "";
  for (const word of words) {
    const next = slug === "" ? word : `${slug}-${word}`;
    if (next.length > maxNameLength) {
      break;
    }
    slug = next;
  }
  if (slug === "") {
    slug = (words[0] ?? "").slice(0, maxNameLength);
  }
  return slug === "" ? fallbackName : slug;
}

export function sessionNameFor(prompt: string, taken: readonly string[]): string {
  const base = slugOf(prompt);
  const names = new Set(taken);
  if (!names.has(base)) {
    return base;
  }
  let suffix = 2;
  while (names.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

export function projectsOf(sessions: readonly Session[]): string[] {
  const projects = new Set(
    sessions.map((session) => session.project).filter((project) => project !== ""),
  );
  return [...projects].sort((left, right) => left.localeCompare(right));
}

export function appSessionDraft(
  prompt: string,
  selectedProject: string,
  sessions: readonly Session[],
): SessionDraft | null {
  const project = selectedProject.trim() !== "" ? selectedProject : (projectsOf(sessions)[0] ?? "");
  if (project === "") {
    return null;
  }
  return {
    prompt,
    project,
    base: "",
    branch: "",
    agent: "",
    model: null,
    account: "",
    approvals: "ask",
    costCap: "",
    shared: false,
    host: "",
    gateways: [],
  };
}

export function isCostCap(raw: string): boolean {
  return raw.trim() === "" || (parseAmountInput(raw) ?? 0) > 0;
}

export function withProject(draft: SessionDraft, project: string): SessionDraft {
  const next = project.trim();
  if (next === draft.project.trim()) {
    return { ...draft, project };
  }
  return { ...draft, project, base: "", branch: "" };
}

export function canLaunch(draft: SessionDraft): boolean {
  return draft.prompt.trim() !== "" && draft.project.trim() !== "" && isCostCap(draft.costCap);
}

function accountNamesOf(vendor: string, accounts: readonly AccountLimits[]): string[] {
  const names = accounts
    .filter((entry) => entry.vendor === vendor && entry.account !== "")
    .map((entry) => entry.account);
  return [...new Set(names)];
}

export function chosenAccountOf(
  vendor: string,
  chosen: string,
  accounts: readonly AccountLimits[],
): string {
  return accountNamesOf(vendor, accounts).includes(chosen) ? chosen : "";
}

export function accountDetailOf(entry: AccountLimits, vendorName: VendorNames): string {
  return entry.plan !== "" ? entry.plan : vendorName(entry.vendor);
}

export function shownAccountOf(
  vendor: string,
  chosen: string,
  accounts: readonly AccountLimits[],
): string {
  const owned = chosenAccountOf(vendor, chosen, accounts);
  if (owned !== "") {
    return owned;
  }
  const names = accountNamesOf(vendor, accounts);
  const [only] = names;
  return names.length === 1 && only !== undefined ? only : "";
}

function onNamedBranch(call: VerbCall, branch: string): VerbCall {
  return { verb: { ...call.verb, open: true }, input: { ...call.input, branch } };
}

export function sessionCreateCall(name: string, draft: SessionDraft): VerbCall {
  const host = draft.host.trim();
  const call = callOf(sessionCreate, {
    name,
    project: draft.project.trim(),
    base: orAbsent(draft.base.trim()),
    model: draft.model?.id,
    vendor: draft.model?.vendor,
    effort: orAbsent(draft.model?.effort ?? ""),
    account: orAbsent(draft.account),
    agent: orAbsent(draft.agent),
    approvals: draft.approvals,
    shared: draft.shared,
    host: host !== "" && host !== localHostName ? host : undefined,
    gateways: draft.gateways.length > 0 ? draft.gateways : undefined,
    "cost-cap": parseAmountInput(draft.costCap) ?? undefined,
  });
  return draft.branch === "" || draft.shared ? call : onNamedBranch(call, draft.branch);
}
