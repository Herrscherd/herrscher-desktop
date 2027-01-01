import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import type { VerbCall } from "../verbs/call";
import { argvOfCall } from "../verbs/call";
import { accountLimits } from "./accountLimits.testing";
import {
  accountDetailOf,
  approvalModeOf,
  appSessionDraft,
  canLaunch,
  chosenAccountOf,
  isCostCap,
  projectsOf,
  type SessionDraft,
  sessionCreation,
  sessionNameFor,
  shownAccountOf,
  withProject,
  withStart,
} from "./newSession";
import type { AccountLimits } from "./providers";
import type { Session } from "./sessions";

const draft: SessionDraft = {
  prompt: "Fix the login bug",
  project: "herrscher",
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
    expect(isCostCap("2,50")).toBe(true);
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
  const withBase: SessionDraft = {
    ...draft,
    base: "main",
    branch: { name: "fix/st", origin: "typed" },
  };

  it("clears the base and keeps the typed branch when another project is chosen", () => {
    expect(withProject(withBase, "other")).toEqual({ ...withBase, project: "other", base: "" });
  });

  it("drops the branch an issue of the former project proposed", () => {
    const proposed: SessionDraft = { ...withBase, branch: { name: "fix/st", origin: "issue" } };
    expect(withProject(proposed, "other").branch).toBeNull();
    expect(withProject(proposed, "herrscher").branch).toEqual(proposed.branch);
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

  it("waits for the daemon's announcement before launching on a named branch", () => {
    const named: SessionDraft = { ...draft, branch: { name: "fix/st", origin: "typed" } };
    expect(canLaunch(named)).toBe(false);
    expect(canLaunch({ ...named, shared: true })).toBe(true);
    expect(canLaunch({ ...named, acceptsBranchName: false })).toBe(true);
  });

  it("needs a valid cost cap", () => {
    expect(canLaunch({ ...draft, costCap: "0" })).toBe(false);
    expect(canLaunch({ ...draft, costCap: "3" })).toBe(true);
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
  const names = (kind: string) => `<${kind}>`;
  const french = translator("fr");
  const cases: [string, Partial<AccountLimits>, string][] = [
    ["the plan alone", { plan: "Claude Max" }, "Claude Max"],
    [
      "the plan and the sign-in",
      { plan: "Claude Max", authMode: "subscription" },
      "Claude Max, connecté par OAuth",
    ],
    [
      "the seat rather than the sign-in",
      { plan: "Claude Team", authMode: "subscription", seat: "développeur" },
      "Claude Team, siège développeur",
    ],
    ["a key and its hint", { authMode: "key", keyHint: "sk-ant…4f2a" }, "console, sk-ant…4f2a"],
    ["the vendor when the usage reports nothing", {}, "<claude>"],
  ];

  it.each(cases)("shows %s", (_, fields, expected) => {
    const entry = accountLimits({ vendor: "claude", account: "Personnel", ...fields });
    expect(accountDetailOf(entry, names, french)).toBe(expected);
  });
});

function readyCall(name: string, value: SessionDraft): VerbCall {
  const creation = sessionCreation(name, value);
  if (creation.kind !== "ready") {
    throw new Error(creation.reason);
  }
  return creation.call;
}

function inputOf(name: string, value: SessionDraft): VerbCall["input"] {
  return readyCall(name, value).input;
}

describe("withStart", () => {
  it("fills an empty prompt and replaces the start placed before it", () => {
    expect(withStart(" \n", "", "/review ")).toBe("/review ");
    expect(withStart("/review ", "/review ", "État, voir #277 ")).toBe("État, voir #277 ");
  });

  it("keeps what was typed and adds the start below it", () => {
    expect(withStart("Corrige le test ", "", "/review ")).toBe("Corrige le test\n\n/review ");
    expect(withStart("/review vite", "/review ", "État, voir #277 ")).toBe(
      "/review vite\n\nÉtat, voir #277 ",
    );
  });

  it("does not repeat a start the prompt already holds, even completed by hand", () => {
    const start = "État, voir #277 ";
    for (const prompt of [
      `Corrige le test\n\n${start}`,
      "État, voir #277\n\n/review ",
      `Corrige le test\n\n${start}sans toucher au reste`,
    ]) {
      expect(withStart(prompt, start, start)).toBe(prompt);
    }
  });

  it("adds a start whose text only begins like one already placed", () => {
    expect(withStart("/reviewer vite", "", "/review ")).toBe("/reviewer vite\n\n/review ");
  });
});

describe("sessionCreation", () => {
  it("resumes a worktree alone: no base, branch, shared switch or host goes with it", () => {
    const resumed: SessionDraft = {
      ...draft,
      base: "origin/master",
      branch: { name: "fix/st", origin: "typed" },
      acceptsBranchName: true,
      shared: true,
      host: "build1",
      worktree: "/w/a",
    };
    const argv = argvOfCall(readyCall("n", resumed));
    expect(argv).toEqual(expect.arrayContaining(["--worktree=/w/a"]));
    expect(argv.join(" ")).not.toMatch(/--base|--branch|--shared|--host/);
    expect(inputOf("n", resumed)).toMatchObject({ worktree: "/w/a", shared: false });
  });

  it("asks for no branch name when a worktree is resumed, and leaves the worktree on a project change", () => {
    const resumed: SessionDraft = {
      ...draft,
      branch: { name: "fix/st", origin: "typed" },
      acceptsBranchName: null,
      worktree: "/w/a",
    };
    expect(canLaunch(resumed)).toBe(true);
    expect(sessionCreation("n", resumed).kind).toBe("ready");
    expect(withProject(resumed, "other").worktree).toBe("");
    expect(withProject(resumed, "herrscher").worktree).toBe("/w/a");
  });

  it("sends no worktree for a draft that starts a new session", () => {
    expect(inputOf("fix-login", draft).worktree).toBeUndefined();
  });

  it("sends the shared switch only when the draft works in the main copy", () => {
    expect(inputOf("fix-login", { ...draft, shared: true })).toMatchObject({ shared: true });
    expect(inputOf("fix-login", draft)).toMatchObject({ shared: false });
  });

  it("sends the host only for a registered host and the gateways for the chosen kinds", () => {
    expect(inputOf("fix-login", { ...draft, host: "build1" })).toMatchObject({ host: "build1" });
    expect(inputOf("fix-login", { ...draft, host: "local" }).host).toBeUndefined();
    expect(inputOf("fix-login", draft).host).toBeUndefined();
    expect(inputOf("fix-login", { ...draft, gateways: ["discord", "telegram"] })).toMatchObject({
      gateways: ["discord", "telegram"],
    });
    expect(inputOf("fix-login", draft).gateways).toBeUndefined();
  });

  it("sends the name, the project and the approval mode for a bare draft", () => {
    expect(inputOf("fix-login", draft)).toMatchObject({
      name: "fix-login",
      project: "herrscher",
      approvals: "ask",
    });
    expect(inputOf("fix-login", draft).base).toBeUndefined();
    expect(inputOf("fix-login", draft).agent).toBeUndefined();
    expect(inputOf("fix-login", draft)["cost-cap"]).toBeUndefined();
  });

  it("starts on the named branch when the daemon announces it, except in the main copy", () => {
    const named: SessionDraft = {
      ...draft,
      base: "origin/master",
      branch: { name: "fix/st", origin: "typed" },
      acceptsBranchName: true,
    };
    expect(argvOfCall(readyCall("n", named))).toEqual(
      expect.arrayContaining(["--base=origin/master", "--branch=fix/st"]),
    );
    const shared = argvOfCall(readyCall("n", { ...named, shared: true, acceptsBranchName: false }));
    expect(shared.join(" ")).not.toContain("--branch");
    expect(argvOfCall(readyCall("n", draft)).join(" ")).not.toContain("--branch");
  });

  it("refuses the named branch when the daemon does not announce it", () => {
    const named: SessionDraft = { ...draft, branch: { name: "fix/st", origin: "typed" } };
    for (const acceptsBranchName of [false, null]) {
      expect(sessionCreation("n", { ...named, acceptsBranchName })).toEqual({
        kind: "refused",
        reason: "newSession.branchNotAnnounced",
      });
    }
  });

  it("trims the project it sends", () => {
    expect(inputOf("n", { ...draft, project: " herrscher " })).toMatchObject({
      project: "herrscher",
    });
  });

  it("sends base, agent and cost cap when given", () => {
    expect(
      inputOf("fix-login", {
        ...draft,
        project: " herrscher ",
        base: "main",
        agent: "reviewer",
        approvals: "plan",
        costCap: "4.5",
      }),
    ).toMatchObject({
      name: "fix-login",
      project: "herrscher",
      base: "main",
      agent: "reviewer",
      approvals: "plan",
      "cost-cap": 4.5,
    });
  });

  it("sends the model with its vendor when one is chosen", () => {
    expect(
      inputOf("n", { ...draft, model: { id: "opus", vendor: "anthropic", effort: "" } }),
    ).toMatchObject({ model: "opus", vendor: "anthropic" });
  });

  it("sends the chosen effort with the model and nothing when no effort is chosen", () => {
    expect(
      inputOf("n", { ...draft, model: { id: "opus", vendor: "anthropic", effort: "high" } }),
    ).toMatchObject({ effort: "high" });
    expect(
      inputOf("n", { ...draft, model: { id: "opus", vendor: "anthropic", effort: "" } }).effort,
    ).toBeUndefined();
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
    expect(inputOf("n", { ...draft, model: claudeModel, account: "" }).account).toBeUndefined();
  });

  it("shows nothing when the vendor has several accounts", () => {
    expect(shownAccountOf("claude", "", [personal, work])).toBe("");
  });

  it("sends the account the user chose, among several", () => {
    expect(chosenAccountOf("claude", "Travail", [personal, work])).toBe("Travail");
    expect(inputOf("n", { ...draft, model: claudeModel, account: "Travail" })).toMatchObject({
      account: "Travail",
    });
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
      inputOf("n", {
        ...draft,
        model: claudeModel,
        host: "build1",
        account: "Personnel",
      }),
    ).toMatchObject({ account: "Personnel" });
  });
});

describe("argv", () => {
  const sessionCreateArgv = (...args: Parameters<typeof readyCall>) =>
    argvOfCall(readyCall(...args));

  it("adds base, agent and cost cap when given", () => {
    const argv = sessionCreateArgv("fix-login", {
      ...draft,
      project: " herrscher ",
      base: "main",
      agent: "reviewer",
      approvals: "plan",
      costCap: "4,5",
    });
    expect(argv).toEqual([
      "session",
      "create",
      "--name=fix-login",
      "--project=herrscher",
      "--base=main",
      "--agent=reviewer",
      "--approvals=plan",
      "--cost-cap=4.5",
    ]);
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

  it("passes --shared only when the draft works in the main copy", () => {
    expect(sessionCreateArgv("fix-login", { ...draft, shared: true })).toContain("--shared");
    expect(sessionCreateArgv("fix-login", draft)).not.toContain("--shared");
  });
});
