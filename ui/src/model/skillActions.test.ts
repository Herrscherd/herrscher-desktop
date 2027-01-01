import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import {
  acceptProposal,
  changeUse,
  checkRepo,
  createSkill,
  editSkill,
  followRepo,
  importSkill,
  judgeLearned,
  promoteSkill,
  refuseProposal,
  revertSkill,
  shareSkill,
  unfollowRepo,
} from "./skillActions";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

function done(text: string): CommandOutcome {
  return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
}

beforeEach(() => {
  daemon.runCommand.mockReset();
  daemon.runCommand.mockResolvedValue(done("{}"));
});

const mine = { kind: "me", name: "" } as const;
const org = { kind: "org", name: "vsk" } as const;
const learnedKey = "agents/Rin/skills/a";
const found = {
  name: "dctl",
  root: "/w/.claude/skills",
  project: "",
  state: "absent",
  shipped: false,
  reason: "",
};
const repo = { origin: " vskstudio/skills ", ref: "", path: "", owner: org };

const sends: [string, () => Promise<unknown>, string[]][] = [
  [
    "accepts the version on screen",
    () => acceptProposal("rust-book", "1", 14, "fr"),
    ["skill", "accept", "rust-book", "1", "--expect=14"],
  ],
  [
    "refuses with the reason typed",
    () => refuseProposal("rust-book", "1", " trop large ", "fr"),
    ["skill", "refuse", "rust-book", "1", "--reason=trop large"],
  ],
  [
    "edits from the version on screen",
    () => editSkill("rust-book", 14, "# a", "", "fr"),
    ["skill", "edit", "rust-book", "--expect=14", "--body=# a"],
  ],
  [
    "goes back to a version",
    () => revertSkill("rust-book", 13, "", "fr"),
    ["skill", "revert", "rust-book", "--to=13"],
  ],
  [
    "shares with an organisation",
    () => shareSkill("rust-book", org, "fr"),
    ["skill", "share", "rust-book", "--owner=org:vsk"],
  ],
  [
    "promotes a learned skill by its key",
    () => promoteSkill(learnedKey, mine, "fr"),
    ["skill", "promote", learnedKey, "--owner=me"],
  ],
  [
    "imports from the folder the skill was found in",
    () => importSkill(found, mine, "fr"),
    ["skill", "import", "dctl", "--from=/w/.claude/skills", "--owner=me"],
  ],
  [
    "creates a skill",
    () => createSkill({ name: " a ", owner: mine, note: "", body: "# a" }, "fr"),
    ["skill", "create", "a", "--owner=me", "--body=# a"],
  ],
  [
    "previews a repository without following it",
    () => followRepo(repo, false, "fr"),
    ["skill", "repo", "follow", "vskstudio/skills", "--owner=org:vsk", "--json"],
  ],
  [
    "follows a repository once confirmed",
    () => followRepo(repo, true, "fr"),
    ["skill", "repo", "follow", "vskstudio/skills", "--owner=org:vsk", "--yes", "--json"],
  ],
  [
    "checks a repository",
    () => checkRepo("1", false, "fr"),
    ["skill", "repo", "check", "1", "--json"],
  ],
  [
    "stops following a repository",
    () => unfollowRepo("1", "fr"),
    ["skill", "repo", "unfollow", "1"],
  ],
  [
    "gives a skill to an agent",
    () => changeUse("a", { agent: "Pixel", active: true, condition: "" }, "fr"),
    ["skill", "activate", "--name=a", "--agent=Pixel", "--json"],
  ],
  [
    "keeps the condition of sessions without an agent",
    () => changeUse("a", { agent: null, active: true, condition: "Cargo.toml" }, "fr"),
    ["skill", "activate", "--name=a", "--default", "--when=Cargo.toml", "--json"],
  ],
  [
    "takes a skill back without sending a condition",
    () => changeUse("a", { agent: null, active: false, condition: "Cargo.toml" }, "fr"),
    ["skill", "activate", "--name=a", "--default", "--off", "--json"],
  ],
];

describe("the commands sent for a skill", () => {
  it.each(sends)("%s", async (_label, send, expected) => {
    await send();
    const [argv] = daemon.runCommand.mock.calls[0] ?? [];
    expect([...argv].sort()).toEqual([...expected].sort());
  });

  it("names the learned skill and the verdict", async () => {
    await judgeLearned(learnedKey, "refuse", "fr");
    expect(JSON.stringify(daemon.runCommand.mock.calls[0])).toContain(learnedKey);
  });

  it("tells when a change ends what the agent inherited", async () => {
    daemon.runCommand.mockResolvedValue(done('{"no_longer_inherits":true}'));
    expect(await changeUse("a", { agent: "Rin", active: false, condition: "" }, "fr")).toEqual({
      ok: true,
      value: true,
    });
  });
});
