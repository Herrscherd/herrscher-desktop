import { describe, expect, it } from "vitest";
import { argvOfCall } from "../verbs/call";
import {
  announcedProviderVerbs,
  parseProviderInstalls,
  providerInstallCall,
  providerLoginCall,
  runningInstalls,
  someInstallEnded,
} from "./providerInstalls";

function installs(...rows: object[]) {
  return parseProviderInstalls(JSON.stringify(rows));
}

describe("installations lues", () => {
  it("garde l’avancement et le journal servis par le démon", () => {
    const lines = [{ text: "signature… ok", tone: "ok" }, { text: "téléchargement" }];
    expect(
      installs({ provider: "codex", state: "running", command: "npm i", percent: 68, lines }),
    ).toEqual([
      {
        provider: "codex",
        state: "running",
        command: "npm i",
        percent: 68,
        lines: [
          { text: "signature… ok", ok: true },
          { text: "téléchargement", ok: false },
        ],
      },
    ]);
  });

  it.each([undefined, null, "68", -1, 101])("dit l’avancement inconnu pour %s", (percent) => {
    expect(installs({ provider: "codex", state: "running", percent })).toMatchObject([
      { percent: null, command: "", lines: [] },
    ]);
  });

  it.each([
    { state: "running" },
    { provider: "codex", state: "paused" },
    { provider: "codex", state: "done", lines: [{ tone: "ok" }] },
  ])("refuse la ligne illisible %j", (row) => {
    expect(installs(row)).toBeNull();
  });
});

describe("suivi des installations", () => {
  it("ne suit que les installations en cours", () => {
    const followed = installs(
      { provider: "codex", state: "running" },
      { provider: "grok", state: "done" },
      { provider: "gemini", state: "failed" },
    );
    expect(runningInstalls(followed ?? [])).toEqual(["codex"]);
  });

  it.each([
    { before: ["codex"], now: [], ended: true },
    { before: ["codex", "grok"], now: ["grok"], ended: true },
    { before: ["codex"], now: ["codex", "grok"], ended: false },
    { before: [], now: ["codex"], ended: false },
  ])("voit une fin entre $before et $now : $ended", ({ before, now, ended }) => {
    expect(someInstallEnded(before, now)).toBe(ended);
  });
});

describe("commandes de provider", () => {
  it("n’annonce que les commandes servies par le démon", () => {
    const verb = (...path: string[]) => ({ path, help: "", params: [], tool: false });
    expect([
      ...announcedProviderVerbs([verb("provider", "install"), verb("provider"), verb("login")]),
    ]).toEqual(["install"]);
  });

  it("nomme le provider visé", () => {
    expect(argvOfCall(providerInstallCall("codex"))).toEqual([
      "provider",
      "install",
      "--name=codex",
    ]);
    expect(argvOfCall(providerLoginCall("claude"))).toEqual(["provider", "login", "--name=claude"]);
  });
});
