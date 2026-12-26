import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import {
  amountEdit,
  amountValue,
  flagValue,
  loadConfigValues,
  parseBoundedAmount,
  setConfigValue,
  unsetConfigValue,
} from "./configValues";
import { connectionTitle, parseConnections } from "./connections";
import { loadConnectorAccounts } from "./connectorAccounts";
import { isOrganisationName, loadOrganisations, organisationRoleKey } from "./organisations";
import { parseRoleGrants } from "./roles";
import { emptyScheduleDraft, scheduleDraftReady, scheduleOfDraft } from "./schedules";
import { diskByRepo } from "./storage";
import { parseVault } from "./vault";
import type { WorktreeRow } from "./worktrees";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

function answers(replies: Record<string, string>) {
  daemon.runCommand.mockImplementation(async (argv: string[]): Promise<CommandOutcome> => {
    const text = replies[argv.join(" ")];
    return text === undefined
      ? { ok: true, reply: { kind: "refused", reason: `refused ${argv.join(" ")}`, notice: null } }
      : { ok: true, reply: { kind: "done", text, notice: null, output: null } };
  });
}

beforeEach(() => {
  daemon.runCommand.mockReset();
});

describe("loadConfigValues", () => {
  it("reads each key by itself, and takes a missing key for its default", async () => {
    daemon.runCommand.mockImplementation(async (argv: string[]): Promise<CommandOutcome> => {
      return argv.includes("--key=compactAt")
        ? { ok: true, reply: { kind: "done", text: "80", notice: null, output: null } }
        : { ok: true, reply: { kind: "refused", reason: "config: no such key", notice: null } };
    });
    const reading = await loadConfigValues(["compactAt", "telemetry.enabled"], "en");
    expect(reading).toEqual({ ok: true, value: { compactAt: 80, "telemetry.enabled": null } });
    expect(daemon.runCommand.mock.calls.every(([argv]) => argv.length === 3)).toBe(true);
  });

  it("reports any other refusal instead of showing a default", async () => {
    answers({});
    expect(await loadConfigValues(["compactAt"], "en")).toMatchObject({ ok: false });
  });

  it("writes a value as the daemon reads it", async () => {
    answers({ "config set --key=telemetry.enabled --value=false": "" });
    expect(await setConfigValue("telemetry.enabled", false, "en")).toBeNull();
  });

  it("gives a key back to the daemon default", async () => {
    answers({ "config unset --key=compactAt": "" });
    expect(await unsetConfigValue("compactAt", "en")).toBeNull();
  });
});

describe("config values", () => {
  it("falls back only when the key holds no flag", () => {
    expect(flagValue({ a: false }, "a", true)).toBe(false);
    expect(flagValue({ a: null }, "a", true)).toBe(true);
    expect(amountValue({ a: 0 }, "a")).toBe(0);
    expect(amountValue({ a: null }, "a")).toBeNull();
  });

  it.each([
    ["0", 0],
    [" 80 ", 80],
    ["100", 100],
    ["101", null],
    ["-1", null],
    ["12.5", null],
    ["", null],
  ])("reads %j within 0 and 100 as %j", (typed, amount) => {
    expect(parseBoundedAmount(typed, { min: 0, max: 100 })).toBe(amount);
  });
});

describe("amountEdit", () => {
  const bounds = { min: 0, max: 100 };

  it.each([
    ["80", 80, { kind: "unchanged" }],
    [" ", null, { kind: "unchanged" }],
    ["", 80, { kind: "cleared" }],
    ["70", 80, { kind: "changed", amount: 70 }],
    ["101", 80, { kind: "refused" }],
  ])("reads %j over %j", (typed, saved, edit) => {
    expect(amountEdit(typed, saved, bounds)).toEqual(edit);
  });
});

describe("parseVault", () => {
  const where = "la clé du coffre est dans le trousseau système";

  it("reads each secret and keeps what the daemon says around them", () => {
    const listed = [
      where,
      "GITHUB TOKEN  token  2026-12-26T10:00:00Z",
      "drive_studio  oauth  2026-12-20T08:30:00Z",
    ].join("\n");
    expect(parseVault(listed)).toEqual({
      secrets: [
        { name: "GITHUB TOKEN", kind: "token", updatedAt: "2026-12-26T10:00:00Z" },
        { name: "drive_studio", kind: "oauth", updatedAt: "2026-12-20T08:30:00Z" },
      ],
      notes: [where],
    });
  });

  it("leaves the sentence of an empty vault to the page", () => {
    expect(parseVault(`${where}\nle coffre ne contient aucune entrée\n`)).toEqual({
      secrets: [],
      notes: [where],
    });
  });
});

describe("loadConnectorAccounts", () => {
  const listed = JSON.stringify([{ path: ["drive", "list"], help: "" }]);

  it("says the family is not served rather than calling it", async () => {
    answers({ "commands --json": listed });
    expect(await loadConnectorAccounts("mail", "en")).toEqual({
      ok: true,
      value: { served: false },
    });
    expect(daemon.runCommand).toHaveBeenCalledTimes(1);
  });

  it("reads the accounts of a served family", async () => {
    answers({
      "commands --json": listed,
      "drive list --json": JSON.stringify([
        { name: "studio", kind: "gdrive" },
        { name: "archives", kind: "dropbox", needs_reconnect: true },
      ]),
    });
    expect(await loadConnectorAccounts("drive", "en")).toEqual({
      ok: true,
      value: {
        served: true,
        accounts: [
          { name: "studio", kind: "gdrive", needsReconnect: false },
          { name: "archives", kind: "dropbox", needsReconnect: true },
        ],
      },
    });
  });

  it("takes the null reply of an empty family for no account", async () => {
    answers({ "commands --json": listed, "drive list --json": "null" });
    expect(await loadConnectorAccounts("drive", "en")).toEqual({
      ok: true,
      value: { served: true, accounts: [] },
    });
  });
});

describe("loadOrganisations", () => {
  it("names the roles the daemon grants in an organisation and no other", () => {
    expect(organisationRoleKey("admin")).toBe("organisation.role.admin");
    expect(organisationRoleKey("member")).toBe("organisation.role.member");
    expect(organisationRoleKey("viewer")).toBeNull();
  });

  it("reads the members of each organisation the person belongs to", async () => {
    answers({
      "whoami --json": JSON.stringify({ name: "Ada", organisations: ["studio"] }),
      "org members studio --json": JSON.stringify([{ person: "ada", role: "owner" }]),
    });
    expect(await loadOrganisations("en")).toEqual({
      ok: true,
      value: [{ name: "studio", members: [{ person: "ada", role: "owner" }] }],
    });
  });

  it("accepts the names the daemon accepts", () => {
    expect(isOrganisationName("studio")).toBe(true);
    expect(isOrganisationName("mon studio")).toBe(false);
    expect(isOrganisationName("org:studio")).toBe(false);
    expect(isOrganisationName("")).toBe(false);
  });
});

describe("parseConnections", () => {
  it("reads the default, the owner and the key hint", () => {
    const rows = parseConnections(
      JSON.stringify([
        { id: "claude:perso", type: "claude", owner: "ada", default: true, keyHint: "sk-...4f2a" },
      ]),
    );
    expect(rows).toEqual([
      {
        id: "claude:perso",
        type: "claude",
        owner: "ada",
        isDefault: true,
        lastUsed: null,
        keyHint: "sk-...4f2a",
      },
    ]);
    expect(rows?.map(connectionTitle)).toEqual(["perso"]);
  });

  it("refuses a list with an unnamed connection", () => {
    expect(parseConnections(JSON.stringify([{ type: "claude" }]))).toBeNull();
  });
});

describe("parseRoleGrants", () => {
  it("reads the role and label of each principal", () => {
    expect(
      parseRoleGrants(
        JSON.stringify({
          "discord:1": { role: "operator", label: "Ada" },
          "cli:2": { role: "viewer" },
        }),
      ),
    ).toEqual([
      { principal: "discord:1", role: "operator", label: "Ada" },
      { principal: "cli:2", role: "viewer", label: "" },
    ]);
  });
});

describe("schedule draft", () => {
  it("is ready once it has a name, a task and a cadence", () => {
    const draft = { ...emptyScheduleDraft(), name: "veille", task: "résume" };
    expect(scheduleDraftReady(draft)).toBe(false);
    expect(scheduleDraftReady({ ...draft, cadence: "24h" })).toBe(true);
  });

  it("sends the interval or the cron, never both, and no empty agent", () => {
    const draft = { ...emptyScheduleDraft(), name: " veille ", task: "résume", cadence: "24h" };
    expect(scheduleOfDraft(draft)).toEqual({ name: "veille", task: "résume", every: "24h" });
    expect(scheduleOfDraft({ ...draft, kind: "cron", cadence: "0 9 * * 1", agent: "Rin" })).toEqual(
      { name: "veille", task: "résume", agent: "Rin", cron: "0 9 * * 1" },
    );
  });
});

describe("diskByRepo", () => {
  const row = (repo: string, size: number | null) => ({ repo, size }) as WorktreeRow;

  it("adds the known sizes of each repository, the largest first", () => {
    expect(
      diskByRepo([row("/r/one", 10), row("/r/two", 40), row("/r/one", null), row("/r/one", 5)]),
    ).toEqual([
      { repo: "two", bytes: 40, measured: 1, worktrees: 1 },
      { repo: "one", bytes: 15, measured: 2, worktrees: 3 },
    ]);
  });
});
