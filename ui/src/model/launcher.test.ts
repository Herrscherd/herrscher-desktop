import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { launcherNameOf, launchText, principalNameOf } from "./launcher";
import type { Session, SessionUsage } from "./sessions";

const fr = translator("fr");

function named(name: string, agent: string): Session {
  return { name, agent } as Session;
}

const root = named("inventaire", "claude");
const child = named("schema", "claude");

describe("principalNameOf", () => {
  it("names the agent of the session, or says it has none", () => {
    expect(principalNameOf(root, null, fr)).toBe("claude");
    expect(principalNameOf(named("notes", ""), null, fr)).toBe("Sans agent");
    expect(principalNameOf(null, null, fr)).toBe("Sans agent");
  });
});

describe("launcherNameOf", () => {
  it("names the principal for a direct sub-agent and the sub-agent for a deeper one", () => {
    expect(launcherNameOf([root], null, fr)).toBe("claude");
    expect(launcherNameOf([root, child], null, fr)).toBe("schema");
  });
});

describe("launchText", () => {
  it("gives the hour only when the start is known", () => {
    const startedAt = new Date(2026, 11, 16, 14, 3).getTime();
    const started = { ...child, usage: { startedAt } as SessionUsage };
    expect(launchText(started, "Claude", "fr", fr)).toBe("Claude, à 14:03");
    expect(launchText({ ...child, usage: null }, "Claude", "fr", fr)).toBe("Claude");
  });
});
