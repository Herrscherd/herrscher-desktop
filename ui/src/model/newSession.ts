import { joinedClauses, type MessageKey, type Translate } from "../i18n";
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

export interface NewBranch {
  name: string;
  origin: "typed" | "issue";
}

export interface SessionDraft {
  prompt: string;
  project: string;
  base: string;
  branch: NewBranch | null;
  acceptsBranchName: boolean | null;
  agent: string;
  model: ModelChoice | null;
  account: string;
  approvals: ApprovalMode;
  costCap: string;
  shared: boolean;
  host: string;
  gateways: string[];
  worktree: string;
}

export type SessionForm = Partial<Omit<SessionDraft, "acceptsBranchName">>;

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
    branch: null,
    acceptsBranchName: null,
    agent: "",
    model: null,
    account: "",
    approvals: "ask",
    costCap: "",
    shared: false,
    host: "",
    gateways: [],
    worktree: "",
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
  const branch = draft.branch?.origin === "typed" ? draft.branch : null;
  return { ...draft, project, base: "", branch, worktree: "" };
}

export function resumedWorktreeOf(draft: SessionDraft): string {
  return draft.worktree.trim();
}

function namedBranchOf(draft: SessionDraft): string {
  return draft.shared || draft.branch === null || resumedWorktreeOf(draft) !== ""
    ? ""
    : draft.branch.name;
}

export function canLaunch(draft: SessionDraft): boolean {
  const awaitingAnnouncement = namedBranchOf(draft) !== "" && draft.acceptsBranchName === null;
  return (
    draft.prompt.trim() !== "" &&
    draft.project.trim() !== "" &&
    isCostCap(draft.costCap) &&
    !awaitingAnnouncement
  );
}

const paragraphBreak = "\n\n";

function startsParagraph(prompt: string, start: string): boolean {
  const opening = start.trim();
  return prompt
    .split(paragraphBreak)
    .some(
      (paragraph) => paragraph.startsWith(opening) && !/^\S/.test(paragraph.slice(opening.length)),
    );
}

export function withStart(prompt: string, placed: string, start: string): string {
  if (prompt.trim() === "" || prompt === placed) {
    return start;
  }
  return startsParagraph(prompt, start) ? prompt : `${prompt.trimEnd()}${paragraphBreak}${start}`;
}

function accountNamesOf(vendor: string, accounts: readonly AccountLimits[]): string[] {
  const names = accounts
    .filter(
      (entry) =>
        entry.vendor === vendor && entry.account !== "" && entry.connection !== "disconnected",
    )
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

export function accountDetailOf(
  entry: AccountLimits,
  vendorName: VendorNames,
  t: Translate,
): string {
  const detail = joinedClauses(
    entry.authMode === "key"
      ? [entry.plan === "" ? t("newSession.accountConsole") : entry.plan, entry.keyHint ?? ""]
      : [entry.plan, connectionOf(entry, t)],
    t,
  );
  return detail === "" ? vendorName(entry.vendor) : detail;
}

function connectionOf(entry: AccountLimits, t: Translate): string {
  if (entry.connection === "disconnected") {
    return t("newSession.accountDisconnected");
  }
  if (entry.seat !== undefined) {
    return t("newSession.accountSeat", { seat: entry.seat });
  }
  return entry.authMode === "subscription" ? t("newSession.accountOAuth") : "";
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

export type SessionCreation =
  | { kind: "ready"; call: VerbCall }
  | { kind: "refused"; reason: MessageKey };

export function sessionCreation(name: string, draft: SessionDraft): SessionCreation {
  return namedBranchOf(draft) === "" || draft.acceptsBranchName === true
    ? { kind: "ready", call: sessionCreateCall(name, draft) }
    : { kind: "refused", reason: "newSession.branchNotAnnounced" };
}

function sessionCreateCall(name: string, draft: SessionDraft): VerbCall {
  const host = draft.host.trim();
  const resumed = resumedWorktreeOf(draft);
  return callOf(sessionCreate, {
    name,
    project: draft.project.trim(),
    worktree: orAbsent(resumed),
    base: resumed === "" ? orAbsent(draft.base.trim()) : undefined,
    branch: orAbsent(namedBranchOf(draft)),
    model: draft.model?.id,
    vendor: draft.model?.vendor,
    effort: orAbsent(draft.model?.effort ?? ""),
    account: orAbsent(draft.account),
    agent: orAbsent(draft.agent),
    approvals: draft.approvals,
    shared: resumed === "" && draft.shared,
    host: resumed === "" && host !== "" && host !== localHostName ? host : undefined,
    gateways: draft.gateways.length > 0 ? draft.gateways : undefined,
    "cost-cap": parseAmountInput(draft.costCap) ?? undefined,
  });
}
