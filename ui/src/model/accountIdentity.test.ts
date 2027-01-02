import { beforeEach, describe, expect, it, vi } from "vitest";
import { type CommandOutcome, runCommand } from "../daemon";
import { loadAccountIdentities, noIdentities, withIdentities } from "./accountIdentity";
import { accountLimits } from "./accountLimits.testing";

vi.mock("../daemon", async (original) => ({
  ...(await original<typeof import("../daemon")>()),
  runCommand: vi.fn(),
}));

const refused: CommandOutcome = {
  ok: true,
  reply: { kind: "refused", reason: "owner only", notice: null },
};

function answers(replies: Record<string, unknown>) {
  vi.mocked(runCommand).mockImplementation(async (argv) => {
    const rows = replies[argv.join(" ")];
    return rows === undefined
      ? refused
      : {
          ok: true,
          reply: { kind: "done", text: JSON.stringify(rows), notice: null, output: null },
        };
  });
}

const accounts = [
  accountLimits({ vendor: "claude", account: "work" }),
  accountLimits({ vendor: "claude", account: "key" }),
  accountLimits({ vendor: "codex", account: "work" }),
];

const accountRows = [
  { vendor: "claude", name: "work", state: "connected", login: "sam@example.com" },
  { vendor: "codex", name: "work", state: "disconnected", login: "" },
];

const connectionRows = [
  { id: "claude:key", type: "claude", keyHint: "sk-ant…4f2a", keyStore: "vault" },
  { id: "codex:work", type: "codex", keyHint: "", keyStore: "ailleurs" },
];

beforeEach(() => {
  vi.mocked(runCommand).mockReset();
});

describe("identité des comptes", () => {
  it("rattache identifiant et clé masquée par provider et par compte", async () => {
    answers({ "account list --json": accountRows, "connection list --json": connectionRows });
    expect(withIdentities(accounts, await loadAccountIdentities("fr"))).toEqual([
      { ...accounts[0], login: "sam@example.com", connection: "connected" },
      { ...accounts[1], keyHint: "sk-ant…4f2a", keyStore: "vault" },
      { ...accounts[2], connection: "disconnected" },
    ]);
  });

  it("garde les clés quand le daemon refuse la liste des comptes", async () => {
    answers({ "connection list --json": connectionRows });
    expect(withIdentities(accounts, await loadAccountIdentities("fr"))[1]).toMatchObject({
      keyHint: "sk-ant…4f2a",
    });
  });

  it("n’invente rien quand le daemon ne répond à aucune des deux", async () => {
    answers({});
    expect(await loadAccountIdentities("fr")).toEqual(noIdentities);
  });
});
