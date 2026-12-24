import { describe, expect, it, vi } from "vitest";
import { translator } from "../i18n";
import { argvOf } from "../verbs/argv";
import { loadConnectionJournal } from "./creation";
import type { Listing, Reading } from "./listing";
import {
  type ApprovalRequest,
  approvalAnswerCommands,
  type ConnectionShare,
  certificateLook,
  connectionLogVerb,
  type DeviceListing,
  devicePairCommand,
  devicePairingAnswerCommands,
  deviceRevokeCommand,
  deviceStatusLook,
  distinctRecipients,
  journalRowLimit,
  mergeJournal,
  pageRead,
  parseApprovalRequests,
  parseConnectionCalls,
  parseConnectionIds,
  parseDeviceListing,
  parseShares,
  requestAge,
  shareKindKey,
  shareLevelKey,
  shareRemoveCall,
  staleKey,
} from "./privacy";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

describe("argv émis par le journal des connexions", () => {
  it("asks the daemon for each connection's log as JSON and bounded", async () => {
    daemon.runCommand.mockImplementation(async (argv: string[]) => ({
      ok: true,
      reply: {
        kind: "done",
        text: argv[1] === "list" ? '[{"id":"claude-perso"}]' : "[]",
        notice: null,
        output: null,
      },
    }));
    await loadConnectionJournal("fr");
    expect(daemon.runCommand).toHaveBeenCalledWith(
      ["connection", "log", "--ref=claude-perso", "--limit=50", "--json"],
      "fr",
    );
  });
});

describe("command templates", () => {
  it("fill their placeholders in the chosen language", () => {
    const fr = translator("fr");
    expect(devicePairCommand(fr)).toBe("herrscher device pair --name=<nom> --role=<rôle>");
    expect(deviceRevokeCommand(fr)).toBe("herrscher device revoke --id=<id>");
    expect(approvalAnswerCommands(fr)).toBe(
      "herrscher approve allow <id>\nherrscher approve deny <id>",
    );
  });

  it("lists the pairing answers with the code and the fingerprint placeholders", () => {
    expect(devicePairingAnswerCommands(translator("en"))).toBe(
      [
        "herrscher device approve --code=<code>",
        "herrscher device approve --code=<code> --fingerprint=<fingerprint>",
        "herrscher device deny --code=<code>",
      ].join("\n"),
    );
  });
});

const pairedDevice = {
  id: "dev_01",
  name: "portable",
  role: "approver",
  status: "active",
  fingerprint: "SHA256:abc",
  createdAt: "2026-12-01T09:00:00Z",
  lastSeen: "2026-12-07T10:00:00Z",
  route: "tailnet",
  platform: "computer",
  node: "node-1",
  login: "shan@example.test",
  certificate: "renewal_due",
  certExpiresAt: "2026-12-20T09:00:00Z",
  lifetimeEndsAt: "2027-01-01T09:00:00Z",
};

const pendingPairing = {
  name: "poste",
  role: "operator",
  fingerprint: "SHA256:def",
  redeemedAt: "2026-12-07T10:05:00Z",
};

function listingJson(devices: unknown[], pending?: unknown): string {
  return JSON.stringify(pending === undefined ? { devices } : { devices, pending });
}

describe("parseDeviceListing", () => {
  it("reads the paired devices and the pairing waiting for approval", () => {
    expect(parseDeviceListing(listingJson([pairedDevice], pendingPairing))).toEqual({
      devices: [
        {
          id: "dev_01",
          name: "portable",
          role: "approver",
          status: "active",
          route: "tailnet",
          platform: "computer",
          login: "shan@example.test",
          node: "node-1",
          lastSeen: Date.parse("2026-12-07T10:00:00Z"),
          certificate: "renewal_due",
          certExpiresAt: Date.parse("2026-12-20T09:00:00Z"),
        },
      ],
      pending: {
        name: "poste",
        role: "operator",
        fingerprint: "SHA256:def",
        redeemedAt: Date.parse("2026-12-07T10:05:00Z"),
      },
    });
  });

  it("reads an empty listing with no pending pairing", () => {
    expect(parseDeviceListing(listingJson([]))).toEqual({ devices: [], pending: null });
  });

  it("reads a zero instant as absent", () => {
    const device = { ...pairedDevice, lastSeen: "0001-01-01T00:00:00Z", certExpiresAt: "" };
    expect(parseDeviceListing(listingJson([device]))?.devices[0]).toMatchObject({
      lastSeen: null,
      certExpiresAt: null,
    });
  });

  it("refuses a device without identifier", () => {
    expect(parseDeviceListing(listingJson([{ ...pairedDevice, id: "" }]))).toBeNull();
  });

  it("refuses a device status outside the daemon vocabulary", () => {
    expect(parseDeviceListing(listingJson([{ ...pairedDevice, status: "paused" }]))).toBeNull();
  });

  it("refuses a device route outside the daemon vocabulary", () => {
    expect(parseDeviceListing(listingJson([{ ...pairedDevice, route: "lan" }]))).toBeNull();
  });

  it("refuses a device platform outside the daemon vocabulary", () => {
    expect(parseDeviceListing(listingJson([{ ...pairedDevice, platform: "tablet" }]))).toBeNull();
  });

  it("refuses a device certificate state outside the daemon vocabulary", () => {
    expect(
      parseDeviceListing(listingJson([{ ...pairedDevice, certificate: "pending" }])),
    ).toBeNull();
  });

  it("refuses a listing without a devices array", () => {
    expect(parseDeviceListing(JSON.stringify({ pending: null }))).toBeNull();
  });

  it("refuses a pending pairing that is not an object", () => {
    expect(parseDeviceListing(listingJson([], "poste"))).toBeNull();
  });
});

describe("parseApprovalRequests", () => {
  const request = {
    id: "req_7",
    session: "sess_a",
    tool: "Bash",
    subject: "go test ./...",
    age: 90_000_000_000,
  };

  it("reads each pending request with its age in nanoseconds", () => {
    expect(parseApprovalRequests(JSON.stringify([request]))).toEqual([
      {
        id: "req_7",
        session: "sess_a",
        tool: "Bash",
        subject: "go test ./...",
        ageNanoseconds: 90_000_000_000,
      },
    ]);
  });

  it("reads an empty list", () => {
    expect(parseApprovalRequests("[]")).toEqual([]);
  });

  it("refuses a request without age", () => {
    const { age: _age, ...withoutAge } = request;
    expect(parseApprovalRequests(JSON.stringify([withoutAge]))).toBeNull();
  });

  it("refuses a request without identifier", () => {
    expect(parseApprovalRequests(JSON.stringify([{ ...request, id: "" }]))).toBeNull();
  });
});

describe("requestAge", () => {
  it("converts the nanosecond age into the time it has waited", () => {
    const now = Date.parse("2026-12-07T10:00:00Z");
    const waited: ApprovalRequest = {
      id: "req_7",
      session: "",
      tool: "Bash",
      subject: "",
      ageNanoseconds: 90_000_000_000,
    };
    expect(requestAge(waited, now)).toEqual({ unit: "minutes", count: 1 });
  });
});

describe("device and certificate looks", () => {
  it("marks a revoked device as an error", () => {
    expect(deviceStatusLook("revoked")).toEqual({ key: "privacy.status.revoked", tone: "err" });
  });

  it("marks a certificate due for renewal as a warning", () => {
    expect(certificateLook("renewal_due")).toEqual({
      key: "privacy.certificate.renewalDue",
      tone: "warn",
    });
  });
});

describe("staleKey", () => {
  it("warns only when a reading exists and the daemon is offline", () => {
    expect(staleKey(false, true)).toBe("privacy.stale");
    expect(staleKey(true, true)).toBeNull();
    expect(staleKey(false, false)).toBeNull();
  });
});

describe("pageRead", () => {
  const devices: Reading<DeviceListing> = { ok: true, value: { devices: [], pending: null } };
  const requests: Listing<ApprovalRequest> = { ok: true, items: [] };
  const shares: Listing<ConnectionShare> = { ok: true, items: [] };
  const failed = {
    ok: false as const,
    failure: { code: "daemon_unreachable" as const, detail: "" },
  };

  it("counts a read only when every listing loaded", () => {
    expect(pageRead(devices, requests, shares)).toBe(true);
    expect(pageRead(devices, failed, shares)).toBe(false);
    expect(pageRead(failed, requests, shares)).toBe(false);
    expect(pageRead(devices, requests, failed)).toBe(false);
    expect(pageRead(null, requests, shares)).toBe(false);
  });
});

describe("parseShares", () => {
  it("reads the shares of connections", () => {
    const json = JSON.stringify([
      {
        id: "c1/person:alex",
        connection: "c1",
        kind: "person",
        target: "alex",
        level: "lire",
        origin: "local",
        grantedBy: "me",
        createdAt: "2026-12-10T09:00:00Z",
      },
    ]);
    const shares = parseShares(json);
    expect(shares).toHaveLength(1);
    expect(shares?.[0]).toMatchObject({ connection: "c1", target: "alex", level: "lire" });
    expect(shares?.[0]?.createdAt).not.toBeNull();
  });

  it("reads an empty list and rejects malformed input", () => {
    expect(parseShares("[]")).toEqual([]);
    expect(parseShares("{}")).toBeNull();
    expect(parseShares('[{"id":"","connection":"c1"}]')).toBeNull();
  });

  it("counts distinct recipients", () => {
    const share = (target: string): ConnectionShare => ({
      id: target,
      connection: "c1",
      kind: "person",
      target,
      level: "lire",
      createdAt: null,
    });
    expect(distinctRecipients([share("alex"), share("alex"), share("equipe")])).toBe(2);
    expect(distinctRecipients([])).toBe(0);
  });
});

describe("shareRemoveCall", () => {
  it("names the connection and the person the daemon unshares", () => {
    const share: ConnectionShare = {
      id: "c1/person:alex",
      connection: "c1",
      kind: "person",
      target: "alex",
      level: "lire",
      createdAt: null,
    };
    expect(shareRemoveCall(share).input).toEqual({ operands: ["c1", "alex"] });
  });
});

describe("shareKindKey and shareLevelKey", () => {
  it("labels each daemon share level and kind", () => {
    expect(shareKindKey("person")).toBe("privacy.shares.kind.person");
    expect(shareLevelKey("lire")).toBe("privacy.shares.level.read");
    expect(shareLevelKey("écrire")).toBe("privacy.shares.level.write");
    expect(shareLevelKey("envoyer")).toBe("privacy.shares.level.send");
    expect(shareLevelKey("administrer")).toBe("privacy.shares.level.admin");
    expect(shareKindKey("constructor")).toBe("privacy.shares.kind.unknown");
    expect(shareLevelKey("toString")).toBe("privacy.shares.level.unknown");
    expect(shareLevelKey("__proto__")).toBe("privacy.shares.level.unknown");
  });

  it("falls back to an unknown label outside the daemon vocabulary", () => {
    expect(shareKindKey("team")).toBe("privacy.shares.kind.unknown");
    expect(shareLevelKey("ecrire")).toBe("privacy.shares.level.unknown");
  });
});

describe("journal des accès", () => {
  it("lit les identifiants des connexions", () => {
    expect(parseConnectionIds('[{"id":"claude-perso","type":"claude"}]')).toEqual(["claude-perso"]);
    expect(parseConnectionIds("[]")).toEqual([]);
    expect(parseConnectionIds('[{"type":"claude"}]')).toBeNull();
    expect(parseConnectionIds("null")).toBeNull();
  });

  it("lit les appels et refuse une ligne sans heure", () => {
    const body =
      '[{"time":"2026-12-13T14:02:00Z","connection":"claude-perso","person":"alex","session":"protocol-schema","method":"POST","path":"/v1/messages","status":200}]';
    expect(parseConnectionCalls(body)).toEqual([
      {
        time: Date.parse("2026-12-13T14:02:00Z"),
        connection: "claude-perso",
        person: "alex",
        session: "protocol-schema",
      },
    ]);
    expect(parseConnectionCalls('[{"connection":"claude-perso"}]')).toBeNull();
    expect(parseConnectionCalls("[]")).toEqual([]);
  });

  it("refuse un journal qui n'est pas une liste", () => {
    expect(parseConnectionCalls('{"calls":[]}')).toBeNull();
    expect(parseConnectionCalls("null")).toBeNull();
    expect(parseConnectionCalls("7")).toBeNull();
  });

  it("refuse une ligne qui n'est pas un objet", () => {
    expect(parseConnectionCalls("[null]")).toBeNull();
    expect(parseConnectionCalls("[7]")).toBeNull();
  });

  it("refuse un appel sans connexion", () => {
    expect(
      parseConnectionCalls(
        '[{"time":"2026-12-13T14:02:00Z","connection":"","person":"alex","session":""}]',
      ),
    ).toBeNull();
  });

  it("trie les appels du plus récent au plus ancien et borne la liste", () => {
    const older = { time: 1000, connection: "a", person: "", session: "" };
    const newer = { time: 3000, connection: "b", person: "", session: "" };
    const middle = { time: 2000, connection: "c", person: "", session: "" };
    expect(mergeJournal([[older], [newer, middle]]).map((call) => call.connection)).toEqual([
      "b",
      "c",
      "a",
    ]);
    const many = Array.from({ length: journalRowLimit + 10 }, (_, index) => ({
      time: index,
      connection: "x",
      person: "",
      session: "",
    }));
    expect(mergeJournal([many])).toHaveLength(journalRowLimit);
  });
});

describe("argv", () => {
  const connectionLogArgs = (ref: string) =>
    argvOf(connectionLogVerb, { ref, limit: journalRowLimit });

  it("demande le journal d'une connexion en JSON et borné", () => {
    expect(connectionLogArgs("claude-perso")).toEqual([
      "connection",
      "log",
      "--ref=claude-perso",
      "--limit=50",
      "--json",
    ]);
  });
});
