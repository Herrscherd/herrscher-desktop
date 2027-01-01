import { describe, expect, it, vi } from "vitest";
import { callFailure } from "../verbs/call";
import { loadAccessJournal, loadPrivacySettings, loadSharedItems } from "./creation";
import type { ConnectionShare } from "./privacy";
import {
  accessEventKey,
  distinctRecipients,
  parseAccessEvents,
  parsePrivacySettings,
  parseSharedItems,
  privacySetCall,
  sharedFromConnection,
  shareKindKey,
  shareLevelKey,
} from "./privacySettings";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const maquetteSettings = JSON.stringify({
  sessions: "project",
  commandlog: true,
  pcaccess: "ask",
  pcopen: [{ name: "alex", minutes: 30 }],
  publiclinks: 0,
});

const sharedItemJson = JSON.stringify([
  {
    id: "s1",
    kind: "session",
    name: "Inventaire du protocole client",
    level: "lire",
    target: { name: "alex", kind: "person", members: null },
    since: "2026-12-10T09:00:00Z",
  },
]);

const connectionShare: ConnectionShare = {
  id: "c1/person:alex",
  connection: "c1",
  kind: "person",
  target: "alex",
  level: "lire",
  createdAt: null,
};

function done(text: string) {
  return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
}

describe("privacy show", () => {
  it("reads the defaults, open PC grants and public links", () => {
    expect(parsePrivacySettings(maquetteSettings)).toEqual({
      sessions: "project",
      commandLog: true,
      pcAccess: "ask",
      pcOpen: [{ name: "alex", minutes: 30 }],
      publicLinks: 0,
    });
  });

  it("reads an absent public link count as unknown, not zero", () => {
    expect(
      parsePrivacySettings(
        JSON.stringify({ sessions: "me", commandlog: false, pcaccess: "refuse" }),
      )?.publicLinks,
    ).toBeNull();
  });

  it("refuses a scope or access level outside the daemon vocabulary", () => {
    expect(
      parsePrivacySettings(
        JSON.stringify({ sessions: "everyone", commandlog: false, pcaccess: "ask" }),
      ),
    ).toBeNull();
    expect(
      parsePrivacySettings(
        JSON.stringify({ sessions: "me", commandlog: false, pcaccess: "maybe" }),
      ),
    ).toBeNull();
  });

  it("refuses a command log flag that is not a boolean", () => {
    expect(
      parsePrivacySettings(JSON.stringify({ sessions: "me", commandlog: "yes", pcaccess: "ask" })),
    ).toBeNull();
  });
});

describe("privacy set", () => {
  it("sends one field per change, with the daemon's spelling", async () => {
    daemon.runCommand.mockResolvedValue(done(""));
    await callFailure(privacySetCall({ field: "commandLog", value: false }), "fr");
    await callFailure(privacySetCall({ field: "sessions", value: "org" }), "fr");
    await callFailure(privacySetCall({ field: "pcAccess", value: "accept" }), "fr");
    expect(daemon.runCommand).toHaveBeenNthCalledWith(
      1,
      ["privacy", "set", "--command-log=false"],
      "fr",
    );
    expect(daemon.runCommand).toHaveBeenNthCalledWith(
      2,
      ["privacy", "set", "--sessions=org"],
      "fr",
    );
    expect(daemon.runCommand).toHaveBeenNthCalledWith(
      3,
      ["privacy", "set", "--pc-access=accept"],
      "fr",
    );
  });
});

describe("shared items", () => {
  it("reads a shared item with its target and date", () => {
    const items = parseSharedItems(sharedItemJson);
    expect(items).toHaveLength(1);
    expect(items?.[0]).toMatchObject({
      id: "s1",
      kind: "session",
      name: "Inventaire du protocole client",
      target: { name: "alex", members: null },
    });
    expect(items?.[0]?.since).not.toBeNull();
  });

  it("refuses a row without a target", () => {
    expect(parseSharedItems('[{"id":"s1","kind":"session","name":"x","level":"lire"}]')).toBeNull();
  });

  it("counts each recipient once", () => {
    const items = [
      connectionShare,
      { ...connectionShare, id: "c2/person:alex" },
      { ...connectionShare, id: "c3/team:vsk", target: "equipe" },
    ].map(sharedFromConnection);
    expect(distinctRecipients(items)).toBe(2);
    expect(distinctRecipients([])).toBe(0);
  });

  it("removes a connection share by its connection and target", () => {
    expect(sharedFromConnection(connectionShare).remove.input).toEqual({
      operands: ["c1", "alex"],
    });
  });

  it("labels each daemon share kind and level", () => {
    expect(shareKindKey("person")).toBe("privacy.shares.kind.person");
    expect(shareKindKey("team")).toBe("privacy.shares.kind.team");
    expect(shareLevelKey("lire")).toBe("privacy.shares.level.read");
    expect(shareLevelKey("écrire")).toBe("privacy.shares.level.write");
    expect(shareLevelKey("envoyer")).toBe("privacy.shares.level.send");
    expect(shareLevelKey("administrer")).toBe("privacy.shares.level.admin");
  });

  it("falls back to an unknown label outside the daemon vocabulary", () => {
    expect(shareKindKey("constructor")).toBe("privacy.shares.kind.unknown");
    expect(shareLevelKey("__proto__")).toBe("privacy.shares.level.unknown");
    expect(shareLevelKey("ecrire")).toBe("privacy.shares.level.unknown");
  });
});

describe("access journal", () => {
  it("reads an access event and refuses an event without a name", () => {
    expect(
      parseAccessEvents(
        '[{"time":"2026-12-10T09:00:00Z","person":"alex","event":"pc_granted","subject":"","minutes":30}]',
      ),
    ).toHaveLength(1);
    expect(parseAccessEvents('[{"person":"alex"}]')).toBeNull();
  });

  it("chooses the sentence from the event kind and the grant duration", () => {
    expect(
      accessEventKey({
        time: null,
        person: "alex",
        event: "session_opened",
        subject: "s",
        minutes: null,
      }),
    ).toBe("privacy.journal.sessionOpened");
    expect(
      accessEventKey({ time: null, person: "alex", event: "pc_granted", subject: "", minutes: 30 }),
    ).toBe("privacy.journal.pcGranted");
    expect(
      accessEventKey({
        time: null,
        person: "alex",
        event: "pc_granted",
        subject: "",
        minutes: null,
      }),
    ).toBe("privacy.journal.pcGrantedOpen");
    expect(
      accessEventKey({
        time: null,
        person: "alex",
        event: "project_read",
        subject: "neublox",
        minutes: null,
      }),
    ).toBe("privacy.journal.projectRead");
    expect(
      accessEventKey({ time: null, person: "alex", event: "invented", subject: "", minutes: null }),
    ).toBe("privacy.journal.unknown");
  });
});

describe("loaders fall back to connection data", () => {
  it("reads the shared items from the privacy family when it answers", async () => {
    daemon.runCommand.mockImplementation(async (argv: string[]) =>
      argv[0] === "privacy" ? done(sharedItemJson) : done("[]"),
    );
    const loaded = await loadSharedItems("fr");
    expect(loaded.ok && loaded.value).toHaveLength(1);
  });

  it("maps the connection shares when the privacy family is unreadable", async () => {
    const shareJson = JSON.stringify([{ ...connectionShare, createdAt: "2026-12-10T09:00:00Z" }]);
    daemon.runCommand.mockImplementation(async (argv: string[]) =>
      argv[0] === "privacy" ? done("no") : done(shareJson),
    );
    const loaded = await loadSharedItems("fr");
    expect(loaded.ok && loaded.value[0]).toMatchObject({
      name: "c1",
      kind: "connection",
      target: { name: "alex", kind: "person" },
    });
  });

  it("maps the connection journal when the privacy family is unreadable", async () => {
    daemon.runCommand.mockImplementation(async (argv: string[]) => {
      if (argv[0] === "privacy") {
        return done("no");
      }
      return done(argv[1] === "list" ? '[{"id":"claude-perso"}]' : "[]");
    });
    const loaded = await loadAccessJournal("fr");
    expect(loaded).toEqual({ ok: true, value: { events: [], denied: 0, unreadable: 0 } });
  });

  it("reads the privacy settings through the show verb", async () => {
    daemon.runCommand.mockResolvedValue(done(maquetteSettings));
    const loaded = await loadPrivacySettings("fr");
    expect(daemon.runCommand).toHaveBeenCalledWith(["privacy", "show", "--json"], "fr");
    expect(loaded.ok).toBe(true);
  });
});
