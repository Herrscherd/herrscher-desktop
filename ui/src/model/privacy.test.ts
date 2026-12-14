import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import type { Listing, Reading } from "./listing";
import {
  type ApprovalRequest,
  approvalAnswerCommands,
  certificateLook,
  type DeviceListing,
  devicePairCommand,
  devicePairingAnswerCommands,
  deviceRevokeCommand,
  deviceStatusLook,
  pageRead,
  parseApprovalRequests,
  parseDeviceListing,
  requestAge,
  staleKey,
} from "./privacy";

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
  const failed = {
    ok: false as const,
    failure: { code: "daemon_unreachable" as const, detail: "" },
  };

  it("counts a read only when both listings loaded", () => {
    expect(pageRead(devices, requests)).toBe(true);
    expect(pageRead(devices, failed)).toBe(false);
    expect(pageRead(failed, requests)).toBe(false);
    expect(pageRead(null, requests)).toBe(false);
  });
});
