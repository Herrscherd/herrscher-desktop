import { describe, expect, it } from "vitest";
import type { FailureCode } from "../daemon";
import { translator } from "../i18n";
import { detailOrNoDetail, failureDetail, failureLead } from "./failure";

const codes: FailureCode[] = [
  "proxy_missing",
  "request_invalid",
  "pipe_broken",
  "daemon_unreachable",
  "reply_unreadable",
  "command_refused",
  "stream_ended",
  "listener_gone",
  "service_refused",
  "service_silent",
  "command_silent",
  "protocol_unsupported",
  "bridge_rejected",
];

const fr = translator("fr");
const en = translator("en");

describe("failureLead", () => {
  it("names each failure code in the chosen language", () => {
    for (const code of codes) {
      expect(failureLead({ code, detail: "" }, fr)).toBe(fr(`failure.${code}`));
      expect(failureLead({ code, detail: "" }, en)).toBe(en(`failure.${code}`));
    }
  });

  it("gives a different lead to each failure code", () => {
    const leads = codes.map((code) => failureLead({ code, detail: "" }, fr));
    expect(new Set(leads).size).toBe(codes.length);
  });

  it("ignores the detail", () => {
    expect(failureLead({ code: "pipe_broken", detail: "tube" }, fr)).toBe(
      failureLead({ code: "pipe_broken", detail: "" }, fr),
    );
  });
});

describe("failureDetail", () => {
  it("gives the detail when the daemon sent one", () => {
    expect(failureDetail({ code: "daemon_unreachable", detail: "no socket" }, fr)).toBe(
      "no socket",
    );
  });

  it("falls back to the no-detail text when the detail is empty", () => {
    expect(failureDetail({ code: "daemon_unreachable", detail: "" }, fr)).toBe(
      fr("daemon.noDetail"),
    );
    expect(failureDetail({ code: "daemon_unreachable", detail: "" }, en)).toBe(
      en("daemon.noDetail"),
    );
  });

  it("never shows the raw source label of an unreadable reply", () => {
    expect(failureDetail({ code: "reply_unreadable", detail: "health" }, fr)).toBe(
      fr("daemon.noDetail"),
    );
    expect(failureDetail({ code: "reply_unreadable", detail: "health" }, en)).toBe(
      en("daemon.noDetail"),
    );
  });

  it("falls back the same way whatever the code", () => {
    for (const code of codes) {
      expect(failureDetail({ code, detail: "" }, fr)).toBe(fr("daemon.noDetail"));
    }
  });
});

describe("detailOrNoDetail", () => {
  it("keeps a refusal reason that is filled", () => {
    expect(detailOrNoDetail("only the owner sets a setting", fr)).toBe(
      "only the owner sets a setting",
    );
  });

  it("falls back to the no-detail text for an empty reason", () => {
    expect(detailOrNoDetail("", en)).toBe(en("daemon.noDetail"));
  });
});
