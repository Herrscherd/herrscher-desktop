import { describe, expect, it } from "vitest";
import {
  approvalModeOf,
  canLaunch,
  isCostCap,
  isLaunchKey,
  launchAccountOf,
  projectsOf,
  type SessionDraft,
  sessionCreateArgv,
  sessionNameFor,
  withProject,
} from "./newSession";
import type { AccountLimits } from "./providers";
import type { Session } from "./sessions";

const draft: SessionDraft = {
  prompt: "Fix the login bug",
  project: "herrscher",
  base: "",
  agent: "",
  model: null,
  approvals: "ask",
  costCap: "",
  shared: false,
  host: "",
  gateways: [],
};

describe("sessionNameFor", () => {
  it("slugs the prompt, dropping accents and punctuation", () => {
    expect(sessionNameFor("Réparer l'authentification, vite !", [])).toBe(
      "reparer-l-authentification-vite",
    );
  });

  it("caps the slug at a word boundary within 40 characters", () => {
    const name = sessionNameFor("alpha beta gamma delta epsilon zeta eta theta iota kappa", []);
    expect(name.length).toBeLessThanOrEqual(40);
    expect(name).toBe("alpha-beta-gamma-delta-epsilon-zeta-eta");
  });

  it("falls back to a fixed name when nothing usable remains", () => {
    expect(sessionNameFor("!!! ???", [])).toBe("session");
  });

  it("suffixes a taken name starting from -2", () => {
    expect(sessionNameFor("fix login", ["fix-login"])).toBe("fix-login-2");
    expect(sessionNameFor("fix login", ["fix-login", "fix-login-2"])).toBe("fix-login-3");
  });

  it("never returns a name that is already taken", () => {
    const taken = ["fix-login", "fix-login-2", "fix-login-3"];
    const name = sessionNameFor("fix login", taken);
    expect(taken).not.toContain(name);
  });
});

const session = (project: string, name: string): Session =>
  ({ id: name, name, project }) as unknown as Session;

describe("projectsOf", () => {
  it("lists each known project once, sorted, without empty ones", () => {
    const sessions = [
      session("zeta", "a"),
      session("", "b"),
      session("alpha", "c"),
      session("zeta", "d"),
    ];
    expect(projectsOf(sessions)).toEqual(["alpha", "zeta"]);
  });
});

describe("isCostCap", () => {
  it("accepts an empty cap and positive decimals", () => {
    expect(isCostCap("")).toBe(true);
    expect(isCostCap("5")).toBe(true);
    expect(isCostCap(" 2.50 ")).toBe(true);
  });

  it("rejects zero, negatives, and non numeric values", () => {
    expect(isCostCap("0")).toBe(false);
    expect(isCostCap("0.0")).toBe(false);
    expect(isCostCap("-1")).toBe(false);
    expect(isCostCap("abc")).toBe(false);
    expect(isCostCap("1e3")).toBe(false);
  });
});

describe("withProject", () => {
  const withBase = { ...draft, base: "main" };

  it("clears the base when another project is chosen", () => {
    const next = withProject(withBase, "other");
    expect(next.project).toBe("other");
    expect(next.base).toBe("");
  });

  it("keeps the base when the same project is chosen again", () => {
    expect(withProject(withBase, "herrscher")).toEqual(withBase);
    expect(withProject(withBase, " herrscher ").base).toBe("main");
  });

  it("leaves the rest of the draft untouched", () => {
    const next = withProject({ ...withBase, prompt: "keep me" }, "other");
    expect(next.prompt).toBe("keep me");
  });
});

describe("canLaunch", () => {
  it("needs a non blank prompt", () => {
    expect(canLaunch({ ...draft, prompt: "" })).toBe(false);
    expect(canLaunch({ ...draft, prompt: "   " })).toBe(false);
    expect(canLaunch(draft)).toBe(true);
  });

  it("needs a project", () => {
    expect(canLaunch({ ...draft, project: "" })).toBe(false);
    expect(canLaunch({ ...draft, project: "   " })).toBe(false);
    expect(canLaunch(draft)).toBe(true);
  });

  it("needs a valid cost cap", () => {
    expect(canLaunch({ ...draft, costCap: "0" })).toBe(false);
    expect(canLaunch({ ...draft, costCap: "3" })).toBe(true);
  });
});

describe("isLaunchKey", () => {
  const press = { key: "Enter", ctrlKey: false, metaKey: false, isComposing: false };

  it("launches on Ctrl+Enter and Cmd+Enter", () => {
    expect(isLaunchKey({ ...press, ctrlKey: true })).toBe(true);
    expect(isLaunchKey({ ...press, metaKey: true })).toBe(true);
  });

  it("does not launch on a plain Enter, another key, or during IME composition", () => {
    expect(isLaunchKey(press)).toBe(false);
    expect(isLaunchKey({ ...press, key: "a", ctrlKey: true })).toBe(false);
    expect(isLaunchKey({ ...press, ctrlKey: true, isComposing: true })).toBe(false);
  });
});

describe("approvalModeOf", () => {
  it("keeps a known mode and falls back to ask", () => {
    expect(approvalModeOf("bypass")).toBe("bypass");
    expect(approvalModeOf("accept-edits")).toBe("accept-edits");
    expect(approvalModeOf("nope")).toBe("ask");
  });
});

describe("sessionCreateArgv", () => {
  it("passes --shared only when the draft works in the main copy", () => {
    expect(sessionCreateArgv("fix-login", { ...draft, shared: true })).toContain("--shared");
    expect(sessionCreateArgv("fix-login", draft)).not.toContain("--shared");
  });
  it("passes --host only for a registered host and --gateways for the chosen kinds", () => {
    expect(sessionCreateArgv("fix-login", { ...draft, host: "build1" })).toContain("--host=build1");
    expect(sessionCreateArgv("fix-login", { ...draft, host: "local" })).not.toContain(
      "--host=local",
    );
    expect(sessionCreateArgv("fix-login", draft).some((arg) => arg.startsWith("--host"))).toBe(
      false,
    );
    expect(
      sessionCreateArgv("fix-login", { ...draft, gateways: ["discord", "telegram"] }),
    ).toContain("--gateways=discord,telegram");
    expect(sessionCreateArgv("fix-login", draft).some((arg) => arg.startsWith("--gateways"))).toBe(
      false,
    );
  });
  it("sends the name, the project and the approval mode for a bare draft", () => {
    expect(sessionCreateArgv("fix-login", draft)).toEqual([
      "session",
      "create",
      "--name=fix-login",
      "--project=herrscher",
      "--approvals=ask",
    ]);
  });

  it("trims the project it sends", () => {
    expect(sessionCreateArgv("n", { ...draft, project: " herrscher " })).toContain(
      "--project=herrscher",
    );
  });

  it("adds base, agent and cost cap when given", () => {
    const argv = sessionCreateArgv("fix-login", {
      ...draft,
      project: " herrscher ",
      base: "main",
      agent: "reviewer",
      approvals: "plan",
      costCap: "4.5",
    });
    expect(argv).toEqual([
      "session",
      "create",
      "--name=fix-login",
      "--project=herrscher",
      "--base=main",
      "--agent=reviewer",
      "--approvals=plan",
      "--cost_cap=4.5",
    ]);
  });

  it("sends the model with its vendor when one is chosen", () => {
    const argv = sessionCreateArgv("n", {
      ...draft,
      model: { id: "opus", vendor: "anthropic", effort: "" },
    });
    expect(argv).toContain("--model=opus");
    expect(argv).toContain("--vendor=anthropic");
  });

  it("sends the chosen effort with the model and nothing when no effort is chosen", () => {
    const chosen = sessionCreateArgv("n", {
      ...draft,
      model: { id: "opus", vendor: "anthropic", effort: "high" },
    });
    expect(chosen).toContain("--effort=high");
    const unchosen = sessionCreateArgv("n", {
      ...draft,
      model: { id: "opus", vendor: "anthropic", effort: "" },
    });
    expect(unchosen.some((arg) => arg.startsWith("--effort"))).toBe(false);
  });
});

describe("launchAccountOf", () => {
  const claudeModel = { id: "opus", vendor: "claude", effort: "" };
  const account = (vendor: string, name: string): AccountLimits => ({
    vendor,
    account: name,
    status: "ready",
    limits: [],
  });

  it("names the only account of the chosen model's vendor", () => {
    const accounts = [account("claude", "Personnel"), account("codex", "Work")];
    expect(launchAccountOf({ ...draft, model: claudeModel }, accounts)).toBe("Personnel");
  });

  it("names nothing when the vendor has several accounts, so the daemon balances them", () => {
    const accounts = [account("claude", "Personnel"), account("claude", "Travail")];
    expect(launchAccountOf({ ...draft, model: claudeModel }, accounts)).toBe("");
  });

  it("names nothing without a chosen model or for a remote host", () => {
    const accounts = [account("claude", "Personnel")];
    expect(launchAccountOf(draft, accounts)).toBe("");
    expect(launchAccountOf({ ...draft, model: claudeModel, host: "build1" }, accounts)).toBe("");
    expect(launchAccountOf({ ...draft, model: claudeModel, host: "local" }, accounts)).toBe(
      "Personnel",
    );
  });

  it("ignores accounts of other vendors and blank names", () => {
    const accounts = [account("codex", "Work"), account("claude", "")];
    expect(launchAccountOf({ ...draft, model: claudeModel }, accounts)).toBe("");
  });

  it("sends --account with the session when the account is unambiguous", () => {
    const accounts = [account("claude", "Personnel")];
    expect(sessionCreateArgv("n", { ...draft, model: claudeModel }, accounts)).toContain(
      "--account=Personnel",
    );
    expect(sessionCreateArgv("n", { ...draft, model: claudeModel })).not.toContain(
      "--account=Personnel",
    );
  });
});
