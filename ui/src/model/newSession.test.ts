import { describe, expect, it } from "vitest";
import { accountLimits } from "./accountLimits.testing";
import {
  accountDetailOf,
  approvalModeOf,
  appSessionDraft,
  canLaunch,
  chosenAccountOf,
  isCostCap,
  isLaunchKey,
  projectsOf,
  type SessionDraft,
  sessionCreateArgv,
  sessionNameFor,
  shownAccountOf,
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
  account: "",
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

describe("appSessionDraft", () => {
  it("uses the selected project and keeps the prompt", () => {
    const draftOfApp = appSessionDraft("Crée une app", "herrscher", [session("zeta", "a")]);
    expect(draftOfApp).toMatchObject({
      prompt: "Crée une app",
      project: "herrscher",
      approvals: "ask",
    });
  });

  it("treats a blank selection as no selection", () => {
    const draftOfApp = appSessionDraft("Crée une app", "   ", [
      session("zeta", "a"),
      session("alpha", "b"),
    ]);
    expect(draftOfApp?.project).toBe("alpha");
  });

  it("falls back to the first known project when none is selected", () => {
    const draftOfApp = appSessionDraft("Crée une app", "", [
      session("zeta", "a"),
      session("alpha", "b"),
    ]);
    expect(draftOfApp?.project).toBe("alpha");
  });

  it("has no draft without any project", () => {
    expect(appSessionDraft("Crée une app", "", [])).toBeNull();
    expect(appSessionDraft("Crée une app", "", [session("", "a")])).toBeNull();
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

  it("launches on the platform modifier with Enter", () => {
    expect(isLaunchKey({ ...press, ctrlKey: true }, "ctrl")).toBe(true);
    expect(isLaunchKey({ ...press, metaKey: true }, "meta")).toBe(true);
  });

  it("ignores the other platform's modifier", () => {
    expect(isLaunchKey({ ...press, metaKey: true }, "ctrl")).toBe(false);
    expect(isLaunchKey({ ...press, ctrlKey: true }, "meta")).toBe(false);
  });

  it("does not launch on a plain Enter, another key, or during IME composition", () => {
    expect(isLaunchKey(press, "ctrl")).toBe(false);
    expect(isLaunchKey({ ...press, key: "a", ctrlKey: true }, "ctrl")).toBe(false);
    expect(isLaunchKey({ ...press, ctrlKey: true, isComposing: true }, "ctrl")).toBe(false);
  });
});

describe("approvalModeOf", () => {
  it("keeps a known mode and falls back to ask", () => {
    expect(approvalModeOf("bypass")).toBe("bypass");
    expect(approvalModeOf("accept-edits")).toBe("accept-edits");
    expect(approvalModeOf("nope")).toBe("ask");
  });
});

describe("accountDetailOf", () => {
  const entry = (plan: string): AccountLimits =>
    accountLimits({ vendor: "claude", account: "Personnel", plan });

  it("shows the plan the usage reports", () => {
    expect(accountDetailOf(entry("Claude Max"))).toBe("Claude Max");
  });

  it("falls back to the vendor when the usage reports no plan", () => {
    expect(accountDetailOf(entry(""))).toBe("claude");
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

describe("account choice", () => {
  const claudeModel = { id: "opus", vendor: "claude", effort: "" };
  const account = (vendor: string, name: string): AccountLimits =>
    accountLimits({ vendor, account: name });
  const personal = account("claude", "Personnel");
  const work = account("claude", "Travail");

  it("shows the only account of the vendor but sends nothing until one is chosen", () => {
    expect(shownAccountOf("claude", "", [personal])).toBe("Personnel");
    expect(chosenAccountOf("claude", "", [personal])).toBe("");
    expect(
      sessionCreateArgv("n", { ...draft, model: claudeModel, account: "" }).some((arg) =>
        arg.startsWith("--account="),
      ),
    ).toBe(false);
  });

  it("shows nothing when the vendor has several accounts", () => {
    expect(shownAccountOf("claude", "", [personal, work])).toBe("");
  });

  it("sends the account the user chose, among several", () => {
    expect(chosenAccountOf("claude", "Travail", [personal, work])).toBe("Travail");
    expect(sessionCreateArgv("n", { ...draft, model: claudeModel, account: "Travail" })).toContain(
      "--account=Travail",
    );
  });

  it("drops a chosen account that belongs to another vendor", () => {
    const codex = account("codex", "Work");
    expect(chosenAccountOf("codex", "Personnel", [personal, codex])).toBe("");
    expect(shownAccountOf("codex", "Personnel", [personal, codex])).toBe("Work");
  });

  it("names nothing without a chosen model", () => {
    expect(shownAccountOf("", "", [personal])).toBe("");
    expect(chosenAccountOf("", "Personnel", [personal])).toBe("");
  });

  it("still sends the chosen account to a remote host, which answers the refusal", () => {
    expect(
      sessionCreateArgv("n", {
        ...draft,
        model: claudeModel,
        host: "build1",
        account: "Personnel",
      }),
    ).toContain("--account=Personnel");
  });
});
