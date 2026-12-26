import { fixtureNowMs, hourMs, minutesAgo } from "./clock";
import { worktree } from "./pages";

const hourSeconds = hourMs / 1000;
const nowSeconds = fixtureNowMs / 1000;
const herrscherRepo = "Herrscherd/herrscher";
const neubloxRepo = "VSKStudio/neublox";
const vogtRepo = "VSKStudio/vogt";

function gibibytes(count: number): number {
  return Math.round(count * 1024 ** 3);
}

export const worktreeSessions = [
  {
    name: "protocol-schema",
    task: "Inventaire du protocole",
    host: "",
    pullRequest: { number: 286, state: "open", draft: false, checks: "passed" },
  },
  { name: "studio-sync", task: "Synchro du studio Roblox", host: "build1" },
] as const;

const worktreeRows = [
  worktree("protocol-schema", herrscherRepo, {
    path: ".herrscher/wt/protocol-schema",
    branch: "feat/protocol-schema",
    size: gibibytes(0.9),
  }),
  worktree("studio-sync", herrscherRepo, {
    path: "/srv/wt/studio-sync",
    host: "build1",
    branch: "feat/studio-sync",
    unpushed: 3,
    size: gibibytes(1.4),
  }),
  worktree("state-legacy", herrscherRepo, {
    path: ".herrscher/wt/state-legacy",
    session: null,
    branch: "fix/state-legacy",
    unpushed: 2,
    size: gibibytes(1.2),
    freeSince: nowSeconds - 48 * hourSeconds,
  }),
  worktree("learned-skills", herrscherRepo, {
    path: ".herrscher/wt/learned-skills",
    session: null,
    branch: "fix/learned-skills-native",
    merged: true,
    ahead: 0,
    size: gibibytes(1.1),
    freeSince: nowSeconds - 90 * hourSeconds,
  }),
  worktree("studio-lint", neubloxRepo, {
    path: ".herrscher/wt/studio-lint",
    session: null,
    branch: "fix/studio-lint",
    merged: true,
    ahead: 0,
    size: gibibytes(1.2),
    freeSince: nowSeconds - 70 * hourSeconds,
  }),
  worktree("place-export", neubloxRepo, {
    path: ".herrscher/wt/place-export",
    session: null,
    branch: "feat/place-export",
    size: gibibytes(0.2),
    freeSince: nowSeconds - 5 * hourSeconds,
  }),
  worktree("cache-tiers", vogtRepo, {
    path: ".herrscher/wt/cache-tiers",
    session: null,
    branch: "feat/cache-tiers",
    merged: true,
    ahead: 0,
    size: gibibytes(0.8),
    freeSince: nowSeconds - 30 * hourSeconds,
  }),
];

const projects = [
  { name: "herrscher", abbrev: "HR", repos: [herrscherRepo] },
  { name: "neublox", abbrev: "NB", repos: [neubloxRepo] },
  { name: "vogt", abbrev: "VG", repos: [vogtRepo] },
];

function branchesReply(project: string, repo: string, total: number, merged: number) {
  const names = [
    ...worktreeRows.filter((row) => row.repo === repo).map((row) => row.branch),
    "master",
  ];
  return [
    `worktree branches --project=${project} --repo=${repo} --json`,
    JSON.stringify({
      project,
      repo,
      current: "master",
      default: "origin/master",
      checkedOut: names,
      fetchedAt: minutesAgo(3),
      local: Array.from({ length: total }, (_, index) => ({
        name: names[index] ?? `fix/essai-${index}`,
        lastCommit: nowSeconds - index * hourSeconds,
        checkedOut: index < names.length,
        ahead: 0,
        behind: 0,
        merged: index >= total - merged,
      })),
    }),
  ];
}

function rulesReply(project: string) {
  return [
    `worktree rules --project=${project} --json`,
    JSON.stringify({
      project,
      rules: [
        { rule: "base", value: "origin", default: true },
        { rule: "template", value: "{type}/{issue}-{titre}", default: true },
        { rule: "after-merge", value: "delete", default: false },
        { rule: "push", value: "turn-end", default: false },
        { rule: "forbidden", value: ["master", "release/*"], default: true },
      ],
    }),
  ];
}

export const worktreesReplies: Record<string, string> = {
  "worktree list --json": JSON.stringify({ worktrees: worktreeRows }),
  "project list --json": JSON.stringify(projects),
  ...Object.fromEntries([
    branchesReply("herrscher", herrscherRepo, 11, 3),
    branchesReply("neublox", neubloxRepo, 5, 1),
    branchesReply("vogt", vogtRepo, 3, 1),
    ...projects.map(({ name }) => rulesReply(name)),
  ]),
};
