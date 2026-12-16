import { describe, expect, it } from "vitest";
import en from "../i18n/en.json";
import fr from "../i18n/fr.json";
import {
  type ApprovalRule,
  orderRulesByDecision,
  parseApprovalRule,
  parseApprovalRules,
  parseMonthSpend,
  parseSpendReport,
  projectShares,
  ruleDecisionLook,
  ruleOriginKey,
  ruleRemovalArgv,
  ruleTarget,
  ruleTargetSegments,
  type ScopedRule,
  scopeGlobalRules,
  scopeSessionRules,
  spendGaps,
} from "./approvals";

describe("parseApprovalRule", () => {
  it("reads the decision, the tool and the glob between parentheses", () => {
    expect(parseApprovalRule("allow Bash(go test ./...)")).toEqual({
      decision: "allow",
      tool: "Bash",
      pattern: "go test ./...",
    });
  });

  it("reads a rule that names a tool without a pattern", () => {
    expect(parseApprovalRule("ask Bash")).toEqual({ decision: "ask", tool: "Bash", pattern: "" });
  });

  it("refuses an unknown decision word", () => {
    expect(parseApprovalRule("permit Bash(ls)")).toBeNull();
  });

  it("refuses a rule that names no tool", () => {
    expect(parseApprovalRule("deny (rm)")).toBeNull();
    expect(parseApprovalRule("deny ")).toBeNull();
  });

  it("refuses an unclosed pattern", () => {
    expect(parseApprovalRule("deny Bash(rm -rf")).toBeNull();
  });

  it("refuses a bare word with no tool", () => {
    expect(parseApprovalRule("allow")).toBeNull();
  });
});

describe("parseApprovalRules", () => {
  it("reads every rule the daemon lists with its origin and date", () => {
    const json = JSON.stringify([
      { rule: "allow Bash(go test ./...)", origin: "agreement", date: "2026-12-01T09:14:00Z" },
      { rule: "deny Bash(git push --force origin master)", origin: "locked", date: "" },
    ]);
    expect(parseApprovalRules(json)).toEqual([
      {
        rule: { decision: "allow", tool: "Bash", pattern: "go test ./..." },
        origin: "agreement",
        date: "2026-12-01T09:14:00Z",
      },
      {
        rule: { decision: "deny", tool: "Bash", pattern: "git push --force origin master" },
        origin: "locked",
        date: "",
      },
    ]);
  });

  it("accepts an empty list", () => {
    expect(parseApprovalRules("[]")).toEqual([]);
  });

  it("rejects a reply that is not a list of rule objects", () => {
    expect(parseApprovalRules("{}")).toBeNull();
    expect(parseApprovalRules("garbage")).toBeNull();
    expect(parseApprovalRules(JSON.stringify([42]))).toBeNull();
    expect(parseApprovalRules(JSON.stringify(["allow Bash(ls)"]))).toBeNull();
  });

  it("rejects a rule object without its origin or date", () => {
    expect(parseApprovalRules(JSON.stringify([{ rule: "allow Bash(ls)", date: "" }]))).toBeNull();
    expect(
      parseApprovalRules(JSON.stringify([{ rule: "allow Bash(ls)", origin: "manual" }])),
    ).toBeNull();
  });

  it("rejects the whole reply when one rule cannot be read", () => {
    expect(
      parseApprovalRules(
        JSON.stringify([
          { rule: "allow Bash(ls)", origin: "manual", date: "" },
          { rule: "permit Bash", origin: "manual", date: "" },
        ]),
      ),
    ).toBeNull();
  });
});

describe("ruleOriginKey", () => {
  it("names every origin the daemon writes and nothing else", () => {
    expect(ruleOriginKey("agreement")).toBe("approvals.origin.agreement");
    expect(ruleOriginKey("locked")).toBe("approvals.origin.locked");
    expect(ruleOriginKey("unknown")).toBeNull();
  });
});

describe("parseMonthSpend", () => {
  it("reads the cost of the month and its split by project", () => {
    const json = JSON.stringify({
      spend: {
        cost: 80,
        projects: [
          { project: "neublox", cost: 32, tokens: 10 },
          { project: "", cost: 8, tokens: 2 },
        ],
      },
    });
    expect(parseMonthSpend(json)).toEqual({
      cost: 80,
      projects: [
        { project: "neublox", cost: 32 },
        { project: "", cost: 8 },
      ],
    });
  });

  it("accepts a month without projects", () => {
    expect(parseMonthSpend(JSON.stringify({ spend: { cost: 0 } }))).toEqual({
      cost: 0,
      projects: [],
    });
  });

  it("refuses a project without a name or a valid cost", () => {
    expect(
      parseMonthSpend(JSON.stringify({ spend: { cost: 1, projects: [{ cost: 1 }] } })),
    ).toBeNull();
    expect(
      parseMonthSpend(
        JSON.stringify({ spend: { cost: 1, projects: [{ project: "vogt", cost: -1 }] } }),
      ),
    ).toBeNull();
    expect(parseMonthSpend(JSON.stringify({ spend: { cost: 1, projects: {} } }))).toBeNull();
  });
});

describe("orderRulesByDecision", () => {
  const rule = (decision: ApprovalRule["decision"], pattern: string) => ({
    rule: { decision, tool: "Bash", pattern },
    origin: "manual",
    date: "2026-11-20",
  });

  it("range les autorisations, puis les demandes, puis les refus, à ordre reçu égal", () => {
    const ordered = orderRulesByDecision([
      rule("allow", "go test ./..."),
      rule("ask", "git push *"),
      rule("deny", "git push --force origin master"),
      rule("deny", "rm -rf ~ /"),
      rule("allow", "scripts/check.sh"),
    ]);
    expect(ordered.map((entry) => entry.rule.pattern)).toEqual([
      "go test ./...",
      "scripts/check.sh",
      "git push *",
      "git push --force origin master",
      "rm -rf ~ /",
    ]);
  });
});

describe("projectShares", () => {
  it("orders the projects by cost and gives each its share of the month", () => {
    const shares = projectShares({
      cost: 80,
      projects: [
        { project: "karamon", cost: 8 },
        { project: "neublox", cost: 32 },
        { project: "herrscher", cost: 28 },
        { project: "vogt", cost: 12 },
      ],
    });
    expect(shares.map((share) => [share.project, share.percent])).toEqual([
      ["neublox", 40],
      ["herrscher", 35],
      ["vogt", 15],
      ["karamon", 10],
    ]);
  });

  it("gives the largest remainders the leftover points, so 40.2/39.9/19.9 gives 40/40/20", () => {
    const shares = projectShares({
      cost: 100,
      projects: [
        { project: "a", cost: 40.2 },
        { project: "b", cost: 39.9 },
        { project: "c", cost: 19.9 },
      ],
    });
    expect(shares.map((share) => share.percent)).toEqual([40, 40, 20]);
  });

  it("keeps a real share visible at 1 % and still totals 100", () => {
    const shares = projectShares({
      cost: 1000,
      projects: [
        { project: "big", cost: 999 },
        { project: "tiny", cost: 0.1 },
      ],
    });
    expect(shares.map((share) => share.percent)).toEqual([99, 1]);
    expect(shares.reduce((sum, share) => sum + share.percent, 0)).toBe(100);
  });

  it("leaves out the projects that cost nothing", () => {
    expect(
      projectShares({
        cost: 5,
        projects: [
          { project: "vogt", cost: 5 },
          { project: "x", cost: 0 },
        ],
      }),
    ).toEqual([{ project: "vogt", cost: 5, percent: 100 }]);
    expect(projectShares({ cost: 0, projects: [] })).toEqual([]);
  });

  it("keeps the shares at 100 when three equal projects cannot split evenly", () => {
    const shares = projectShares({
      cost: 3,
      projects: [
        { project: "neublox", cost: 1 },
        { project: "herrscher", cost: 1 },
        { project: "vogt", cost: 1 },
      ],
    });
    expect(shares.map((share) => share.percent)).toEqual([34, 33, 33]);
    expect(shares.reduce((sum, share) => sum + share.percent, 0)).toBe(100);
  });

  it("never shows 0% for a project that spent something", () => {
    const shares = projectShares({
      cost: 1000,
      projects: [
        { project: "neublox", cost: 999 },
        { project: "vogt", cost: 1 },
      ],
    });
    expect(shares).toEqual([
      { project: "neublox", cost: 999, percent: 99 },
      { project: "vogt", cost: 1, percent: 1 },
    ]);
  });
});

describe("ruleTarget", () => {
  it("shows the pattern inside the tool name", () => {
    const rule: ApprovalRule = { decision: "allow", tool: "Bash", pattern: "go test ./..." };
    expect(ruleTarget(rule)).toBe("Bash(go test ./...)");
  });

  it("shows the bare tool name when there is no pattern", () => {
    expect(ruleTarget({ decision: "ask", tool: "Bash", pattern: "" })).toBe("Bash");
  });
});

describe("ruleTargetSegments", () => {
  it("cuts the target after each slash and dot of the pattern", () => {
    expect(
      ruleTargetSegments({ decision: "allow", tool: "Bash", pattern: "scripts/check.sh" }),
    ).toEqual(["Bash(scripts/", "check.", "sh)"]);
  });

  it("joins back to the exact rule target", () => {
    const rules: ApprovalRule[] = [
      { decision: "ask", tool: "Bash", pattern: "git push *" },
      { decision: "deny", tool: "Bash", pattern: "rm -rf ~ /" },
      { decision: "allow", tool: "Bash", pattern: "go test ./..." },
      { decision: "allow", tool: "Bash", pattern: "" },
    ];
    for (const rule of rules) {
      expect(ruleTargetSegments(rule).join("")).toBe(ruleTarget(rule));
    }
  });

  it("never puts a zero-width space in a segment", () => {
    const segments = ruleTargetSegments({ decision: "allow", tool: "Bash", pattern: "a/b.c" });
    expect(segments.some((segment) => segment.includes("\u200B"))).toBe(false);
  });
});

describe("ruleDecisionLook", () => {
  it("gives each decision its own message and tone", () => {
    expect(ruleDecisionLook({ decision: "allow", tool: "Bash", pattern: "" })).toEqual({
      key: "approvals.action.allow",
      tone: "ok",
    });
    expect(ruleDecisionLook({ decision: "ask", tool: "Bash", pattern: "" })).toEqual({
      key: "approvals.action.ask",
      tone: "warn",
    });
    expect(ruleDecisionLook({ decision: "deny", tool: "Bash", pattern: "" })).toEqual({
      key: "approvals.action.deny",
      tone: "err",
    });
  });
});

describe("parseSpendReport", () => {
  const complete = { spend: { cost: 6.42, unpriced: [] } };

  it("reads the cost of the spend of the period", () => {
    expect(parseSpendReport(JSON.stringify({ range: "24h", spend: { cost: 6.42 } }))).toEqual({
      cost: 6.42,
      ledgerTruncated: false,
      transcriptsPending: false,
      pricesMissing: false,
      unreadable: 0,
      unpriced: [],
    });
  });

  it("accepts a period that cost nothing", () => {
    expect(parseSpendReport(JSON.stringify({ spend: { cost: 0 } }))?.cost).toBe(0);
  });

  it("reads each signal that the daemon puts on the snapshot", () => {
    const json = JSON.stringify({
      ledgerTruncated: true,
      transcriptsPending: true,
      pricesMissing: true,
      unreadable: 3,
      spend: { cost: 1, unpriced: ["gpt-x", "claude-y"] },
    });
    expect(parseSpendReport(json)).toEqual({
      cost: 1,
      ledgerTruncated: true,
      transcriptsPending: true,
      pricesMissing: true,
      unreadable: 3,
      unpriced: ["gpt-x", "claude-y"],
    });
  });

  it("treats a signal the daemon leaves out as absent", () => {
    const report = parseSpendReport(
      JSON.stringify({ ledgerTruncated: "yes", unreadable: -2, ...complete }),
    );
    expect(report?.ledgerTruncated).toBe(false);
    expect(report?.unreadable).toBe(0);
  });

  it("rejects a reply without a spend cost", () => {
    expect(parseSpendReport("{}")).toBeNull();
    expect(parseSpendReport(JSON.stringify({ spend: {} }))).toBeNull();
    expect(parseSpendReport(JSON.stringify({ spend: { cost: "6.42" } }))).toBeNull();
    expect(parseSpendReport("garbage")).toBeNull();
  });

  it("rejects a negative cost", () => {
    expect(parseSpendReport(JSON.stringify({ spend: { cost: -1 } }))).toBeNull();
  });
});

describe("spendGaps", () => {
  const clear = {
    cost: 2,
    ledgerTruncated: false,
    transcriptsPending: false,
    pricesMissing: false,
    unreadable: 0,
    unpriced: [],
  };

  it("shows nothing when the total is complete", () => {
    expect(spendGaps(clear)).toEqual([]);
  });

  it("names the truncated ledger", () => {
    expect(spendGaps({ ...clear, ledgerTruncated: true })).toEqual([
      { key: "approvals.spend.gap.ledgerTruncated", params: {} },
    ]);
  });

  it("names the transcripts still being read", () => {
    expect(spendGaps({ ...clear, transcriptsPending: true })).toEqual([
      { key: "approvals.spend.gap.transcriptsPending", params: {} },
    ]);
  });

  it("names the missing price list", () => {
    expect(spendGaps({ ...clear, pricesMissing: true })).toEqual([
      { key: "approvals.spend.gap.pricesMissing", params: {} },
    ]);
  });

  it("names unreadable transcripts only when there are some", () => {
    expect(spendGaps({ ...clear, unreadable: 1 })).toEqual([
      { key: "approvals.spend.gap.unreadable", params: {} },
    ]);
    expect(spendGaps({ ...clear, unreadable: 0 })).toEqual([]);
  });

  it("lists the models without a known rate", () => {
    expect(spendGaps({ ...clear, unpriced: ["gpt-x", "claude-y"] })).toEqual([
      { key: "approvals.spend.gap.unpriced", params: { models: "gpt-x, claude-y" } },
    ]);
  });

  it("keeps one line per signal, in the order of the page", () => {
    const gaps = spendGaps({
      cost: 2,
      ledgerTruncated: true,
      transcriptsPending: true,
      pricesMissing: true,
      unreadable: 2,
      unpriced: ["gpt-x"],
    });
    expect(gaps.map((gap) => gap.key)).toEqual([
      "approvals.spend.gap.ledgerTruncated",
      "approvals.spend.gap.transcriptsPending",
      "approvals.spend.gap.pricesMissing",
      "approvals.spend.gap.unreadable",
      "approvals.spend.gap.unpriced",
    ]);
  });
});

describe("scopeGlobalRules", () => {
  it("gives every rule read from the global list the scope of all sessions", () => {
    const records =
      parseApprovalRules(
        JSON.stringify([
          { rule: "allow Bash(go test ./...)", origin: "manual", date: "" },
          { rule: "deny Bash(git push --force origin master)", origin: "locked", date: "" },
        ]),
      ) ?? [];
    const rows = scopeGlobalRules(records);
    expect(rows.map((row) => row.scope)).toEqual([{ kind: "all" }, { kind: "all" }]);
    expect(rows.map((row) => row.rule)).toEqual(records.map((record) => record.rule));
    expect(rows.map((row) => row.origin)).toEqual(["manual", "locked"]);
  });
});

describe("scopeSessionRules", () => {
  it("gives every rule of a session the scope of that session", () => {
    const records =
      parseApprovalRules(
        JSON.stringify([{ rule: "ask go test ./...", origin: "session", date: "" }]),
      ) ?? [];
    expect(scopeSessionRules("neublox-refacto", records)).toEqual([
      {
        rule: records[0]?.rule,
        origin: "session",
        date: "",
        scope: { kind: "session", name: "neublox-refacto" },
      },
    ]);
  });
});

describe("ruleRemovalArgv", () => {
  it("removes a global rule by its rendered text", () => {
    const scoped: ScopedRule = {
      rule: { decision: "allow", tool: "Bash", pattern: "go test ./..." },
      origin: "manual",
      date: "",
      scope: { kind: "all" },
    };
    expect(ruleRemovalArgv(scoped)).toEqual(["approve", "rule", "--rm=allow Bash(go test ./...)"]);
  });

  it("removes a session rule inside the session that holds it", () => {
    const scoped: ScopedRule = {
      rule: { decision: "ask", tool: "go test ./...", pattern: "" },
      origin: "session",
      date: "",
      scope: { kind: "session", name: "neublox-refacto" },
    };
    expect(ruleRemovalArgv(scoped)).toEqual([
      "approve",
      "rule",
      "--rm=ask go test ./...",
      "--session=neublox-refacto",
    ]);
  });
});

describe("transcript gap wording", () => {
  it("names no vendor in the pending transcripts sentence", () => {
    for (const catalog of [en, fr]) {
      expect(catalog["approvals.spend.gap.transcriptsPending"]).not.toMatch(/claude|codex/i);
    }
  });
});
