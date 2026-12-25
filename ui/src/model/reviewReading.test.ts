import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { readReview } from "./reviewReading";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const first = "9e9c77d8f05393e469d0aa6d2e6122d15d5413a9";
const second = "43501bf516c56bea4fbdc1f4a85d19e855fe9e08";

const session = "protocole";

let liveHead = first;
let pushAfterDiff = false;
let diffHeadNamed = true;

function pushedDuringRead(): string {
  const read = liveHead;
  if (pushAfterDiff) {
    liveHead = second;
    pushAfterDiff = false;
  }
  return read;
}

const replies: Record<string, () => unknown> = {
  "session changes": () => ({
    base: "origin/master",
    head: "feat/schema",
    headSha: diffHeadNamed ? pushedDuringRead() : undefined,
    files: [],
    totals: { files: 0, added: 0, removed: 0 },
    truncated: false,
  }),
  "session git": () => ({}),
  "session commits": () => ({ commits: [], total: 0, truncated: false }),
  "session pr show": () => ({
    recorded: true,
    number: 286,
    state: "open",
    merge: "clean",
    checks: "passed",
    headSha: liveHead,
  }),
  "session pr status": () => ({ title: "Schéma", state: "open" }),
  "session pr comments": () => [],
  "session pr checks": () => [],
  "session pr reviewers": () => ({ known: true, reviewers: [] }),
};

beforeEach(() => {
  liveHead = first;
  pushAfterDiff = false;
  diffHeadNamed = true;
  daemon.runCommand.mockReset();
  daemon.runCommand.mockImplementation(async (argv: string[]): Promise<CommandOutcome> => {
    const verb = argv.filter((word) => !word.startsWith("--")).join(" ");
    const text = JSON.stringify(replies[verb]?.());
    return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
  });
});

async function headRead() {
  const reading = await readReview(session, true, "fr");
  if (!reading.ok) {
    throw new Error("la revue n'a pas été lue");
  }
  return reading.value.reviewedHead;
}

describe("readReview", () => {
  it("verrouille la décision quand la pull request avance entre les deux lectures, puis rend la nouvelle tête relue", async () => {
    pushAfterDiff = true;
    expect(await headRead()).toEqual({ kind: "locked", lock: "headMoved" });
    expect(await headRead()).toEqual({ kind: "shown", sha: second });
  });

  it("verrouille la décision quand le démon ne dit pas la tête du diff", async () => {
    diffHeadNamed = false;
    expect(await headRead()).toEqual({ kind: "locked", lock: "headUnknown" });
  });
});
