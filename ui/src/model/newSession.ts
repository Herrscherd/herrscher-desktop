import type { ShortcutModifier } from "./focus";
import { localHostName } from "./hosts";
import type { AccountLimits } from "./providers";
import type { Session } from "./sessions";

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
  agent: string;
  model: ModelChoice | null;
  account: string;
  approvals: ApprovalMode;
  costCap: string;
  shared: boolean;
  host: string;
  gateways: string[];
}

export interface LaunchPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  isComposing: boolean;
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
  const value = raw.trim();
  if (value === "") {
    return true;
  }
  return /^\d+(\.\d+)?$/.test(value) && Number(value) > 0;
}

export function withProject(draft: SessionDraft, project: string): SessionDraft {
  const next = project.trim();
  if (next === draft.project.trim()) {
    return { ...draft, project };
  }
  return { ...draft, project, base: "" };
}

export function canLaunch(draft: SessionDraft): boolean {
  return draft.prompt.trim() !== "" && draft.project.trim() !== "" && isCostCap(draft.costCap);
}

export function isLaunchKey(press: LaunchPress, modifier: ShortcutModifier): boolean {
  const modifierHeld = modifier === "meta" ? press.metaKey : press.ctrlKey;
  return press.key === "Enter" && modifierHeld && !press.isComposing;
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

export function accountDetailOf(entry: AccountLimits): string {
  return entry.plan !== "" ? entry.plan : entry.vendor;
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

export function sessionCreateArgv(name: string, draft: SessionDraft): string[] {
  const argv = ["session", "create", `--name=${name}`];
  argv.push(`--project=${draft.project.trim()}`);
  const base = draft.base.trim();
  if (base !== "") {
    argv.push(`--base=${base}`);
  }
  if (draft.model !== null) {
    argv.push(`--model=${draft.model.id}`, `--vendor=${draft.model.vendor}`);
    if (draft.model.effort !== "") {
      argv.push(`--effort=${draft.model.effort}`);
    }
  }
  if (draft.account !== "") {
    argv.push(`--account=${draft.account}`);
  }
  if (draft.agent !== "") {
    argv.push(`--agent=${draft.agent}`);
  }
  argv.push(`--approvals=${draft.approvals}`);
  if (draft.shared) {
    argv.push("--shared");
  }
  const host = draft.host.trim();
  if (host !== "" && host !== localHostName) {
    argv.push(`--host=${host}`);
  }
  if (draft.gateways.length > 0) {
    argv.push(`--gateways=${draft.gateways.join(",")}`);
  }
  const costCap = draft.costCap.trim();
  if (costCap !== "") {
    argv.push(`--cost_cap=${costCap}`);
  }
  return argv;
}
