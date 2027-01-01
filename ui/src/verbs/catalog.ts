import { family, flag, list, number, text } from "./declare";
import { session, sessionPr, sessions } from "./families";

const account = family("account");

export const accountAdd = account.act("add", { operands: ["vendor", "name"] as const });
export const accountRemove = account.act("remove", { operands: ["vendor", "name"] as const });

const agent = family("agent");

export const agentCreate = agent.act("create", {
  params: {
    name: text(true),
    tags: list(),
    backend: text(),
    host: text(),
    soul: text(),
  },
});
export const agentDelete = agent.act("delete", { params: { name: text(true) } });
export const agentRename = agent.act("rename", {
  params: { name: text(true), "new-name": text(true) },
});
export const agentSetBudget = agent.act("set-budget", {
  params: { name: text(true), "session-cost": number() },
});
export const agentSetDefault = agent.act("set-default", { params: { name: text() } });
export const agentSetDefaultReviewer = agent.act("set-default-reviewer", {
  params: { name: text() },
});
export const agentSetReply = agent.act("set-reply", {
  params: { name: text(), rule: text() },
});
export const agentSetSoul = agent.act("set-soul", {
  params: { name: text(true), soul: text(true) },
});

const agentSetFallback = agent.act("set-fallback", {
  params: { name: text(true), value: text(true) },
});

export const agentFieldVerbs = {
  avatar: agent.act("set-avatar", { params: { name: text(true), value: text(true) } }),
  description: agent.act("set-description", { params: { name: text(true), value: text(true) } }),
  color: agent.act("set-color", { params: { name: text(true), value: text(true) } }),
  language: agent.act("set-language", { params: { name: text(true), value: text(true) } }),
  tags: agent.act("set-tags", { params: { name: text(true), value: text(true) } }),
  model: agent.act("set-model", { params: { name: text(true), value: text(true) } }),
  host: agent.act("set-host", { params: { name: text(true), value: text(true) } }),
  account: agent.act("set-account", { params: { name: text(true), value: text(true) } }),
  accountFallback: agentSetFallback,
  fallbackModel: agentSetFallback,
} as const;

const approve = family("approve");

export const approveAllow = approve.act("allow", {
  params: { id: text(), session: flag(), always: flag() },
});
export const approveDeny = approve.act("deny", { params: { id: text(), reason: text() } });
export const approveRule = approve.act("rule", {
  params: { rule: text(), rm: text(), session: text() },
});
export const approveDefaultsWrite = approve.act("defaults", {
  params: {
    wait: text(),
    mode: text(),
    "session-cost": number(),
    "day-cost": number(),
    subagents: text(),
    subscriptions: text(),
  },
});
export const approveQuietWrite = approve.act("quiet", {
  params: { from: text(), to: text(), remind: text() },
});

const config = family("config");

export const configUnset = config.act("unset", { params: { key: text(true) } });

export const configSet = config.act("set", {
  params: { key: text(true), value: text(true) },
});

const connection = family("connection");

export const connectionUnshare = connection.act("unshare", {
  operands: ["connection", "target"] as const,
});
export const connectionDefault = connection.act("default", { params: { ref: text() } });
export const connectionRemove = connection.act("remove", { params: { ref: text() } });

const device = family("device");

export const devicePair = device.act("pair", {
  params: { name: text(), role: text(), platform: text() },
});

const env = family("env");

export const envSet = env.act("set", { params: { key: text(true), value: text(true) } });

const host = family("host");

export const hostAdd = host.act("add", {
  params: {
    name: text(),
    ssh: text(true),
    workspace: text(true),
    "host-key": text(),
    "allow-project": text(),
  },
});
export const hostSet = host.act("set", {
  params: {
    name: text(),
    "when-full": text(),
    "max-sessions": text(),
    "allow-project": text(),
    "allow-all-projects": flag(),
  },
});
export const hostCheck = host.act("check", { params: { name: text() } });
export const hostProvision = host.act("provision", { params: { name: text() } });
export const hostStart = host.act("start", { params: { name: text() } });
export const hostRemove = host.act("rm", { params: { name: text() } });
export const hostTrust = host.act("trust", {
  params: { name: text(), "host-key": text() },
});

const mcp = family("mcp");

export const mcpAdd = mcp.act("add", {
  params: { name: text(), command: text(), args: text(), url: text() },
});
export const mcpImport = mcp.act("import", {
  params: { from: text(true), "trust-tracked": flag() },
});
export const mcpConnect = mcp.act("connect", { params: { name: text() } });
export const mcpRestart = mcp.act("restart", { params: { name: text() } });
export const mcpRule = mcp.act("rule", {
  params: { name: text(), tool: text(), rule: text() },
});
export const mcpEnable = mcp.act("enable", {
  params: { name: text(), agent: text(), session: text(), default: flag() },
});
export const mcpDisable = mcp.act("disable", {
  params: { name: text(), agent: text(), session: text(), default: flag() },
});

const skill = family("skill");

export const skillCreate = skill.act("create", {
  params: { owner: text(), note: text(), body: text() },
  operands: ["name"] as const,
});
export const skillEdit = skill.act("edit", {
  params: { note: text(), body: text(), expect: number() },
  operands: ["name"] as const,
});
export const skillRevert = skill.act("revert", {
  params: { to: number(true), note: text() },
  operands: ["name"] as const,
});
export const skillShare = skill.act("share", {
  params: { owner: text(true) },
  operands: ["name"] as const,
});
export const skillPromote = skill.act("promote", {
  params: { owner: text(), note: text(), as: text() },
  operands: ["key"] as const,
});
export const skillImport = skill.act("import", {
  params: { owner: text(), from: text() },
  operands: ["name"] as const,
});
export const skillAccept = skill.act("accept", {
  params: { expect: number() },
  operands: ["name", "id"] as const,
});
export const skillRefuse = skill.act("refuse", {
  params: { reason: text() },
  operands: ["name", "id"] as const,
});
export const skillRepoUnfollow = skill
  .with({ segment: "repo" })
  .act("unfollow", { operands: ["id"] as const });

export const sessionCreate = sessions.act("create", {
  params: {
    name: text(true),
    project: text(),
    base: text(),
    branch: text(),
    worktree: text(),
    model: text(),
    vendor: text(),
    effort: text(),
    account: text(),
    agent: text(),
    approvals: text(),
    shared: flag(),
    host: text(),
    gateways: list(),
    "cost-cap": number(),
  },
});
export const sessionFollow = session.act("follow", {
  params: { gateway: text(true), mode: text(), level: text() },
});
export const sessionUnfollow = session.act("unfollow", {
  params: { gateway: text(true) },
});
export const sessionMove = session.act("move", {
  params: { host: text(true), wait: flag() },
});
export const sessionResume = session.act("resume");
export const sessionArchive = session.act("archive");
export const sessionInterrupt = session.act("interrupt");
export const sessionSetAccount = session.act("set-account", {
  params: { profile: text() },
});
export const sessionSetMode = session.act("set-mode", { params: { mode: text(true) } });
export const sessionSetBudget = session.act("set-budget", {
  params: { "cost-cap": number() },
});
export const sessionCommit = session.act("commit", {
  params: { message: text(true), all: flag() },
});
export const sessionPush = session.act("push");
export const sessionRevert = session.act("revert", {
  params: { path: text(true), hash: text(true) },
});
export const sessionSend = session.act("send", {
  params: { text: text(true), attachments: text() },
});

export const prReply = sessionPr.act("reply", {
  params: { thread: text(true), body: text(true) },
});
const sessionComment = session.with({ segment: "comment" });
export const sessionCommentAdd = sessionComment.act("add", {
  params: { path: text(true), line: number(true), body: text(true) },
});
export const sessionCommentReply = sessionComment.act("reply", {
  params: { comment: text(true), body: text(true) },
});
export const sessionCommentResolve = sessionComment.act("resolve", {
  params: { comment: text(true) },
});
export const prCommentLine = sessionPr.act("comment-line", {
  params: { path: text(true), line: number(true), body: text(true) },
});
export const prResolve = sessionPr.act("resolve", { params: { thread: text(true) } });
export const prOpen = sessionPr.act("open", { params: { title: text(true) } });
export const prReady = sessionPr.act("ready");
export const prApprove = sessionPr.act("approve", { params: { confirm: text(true) } });
export const prRequestChanges = sessionPr.act("request-changes", {
  params: { confirm: text(true), body: text(true) },
});
export const prReview = sessionPr.act("review", { params: { agent: text(true) } });
export const prMerge = sessionPr.act("merge", { params: { confirm: text(true) } });

const uiApps = family("ui apps");

export const uiAppsSet = uiApps.act("set", {
  params: { id: text(true), app: text(true), "if-revision": text() },
});
export const uiAppsDelete = uiApps.act("delete", {
  params: { id: text(true), "if-revision": text() },
});

const uiPrefs = family("ui prefs");

export const uiPrefsSet = uiPrefs.act("set", {
  params: { profile: text(true), "if-revision": text() },
});
export const uiPrefsReset = uiPrefs.act("reset", { params: { "if-revision": text() } });

const worktree = family("worktree");

export const worktreeDeleteBranch = worktree.act("delete-branch", {
  params: { project: text(true), repo: text(), branch: text(true) },
});
export const worktreeDelete = worktree.act("delete", {
  params: { path: text(true), host: text(), force: flag() },
});
export const worktreeSetRules = worktree.act("set-rules", {
  params: {
    project: text(true),
    base: text(),
    template: text(),
    "after-merge": text(),
    push: text(),
    forbidden: list(),
  },
});

const settings = family("settings");

export const settingsSet = settings.act("set", {
  params: { plugin: text(true), key: text(true), value: text() },
});

const org = family("org");

export const orgCreate = org.act("create", { operands: ["organisation"] as const });
export const orgJoin = org.act("join", { operands: ["token"] as const });
export const orgLeave = org.act("leave", { operands: ["organisation"] as const });

export const pluginAdd = family("plugin").act("add", { params: { module: text() } });

const project = family("project");

export const projectAdd = project.act("add", {
  params: { project: text(true), member: text(true), role: text(true) },
});
export const projectRemove = project.act("remove", {
  params: { project: text(true), member: text(true) },
});
export const projectVisibility = project.act("visibility", {
  params: { project: text(true), visibility: text(true) },
});

export const projectHostAdd = project.act("host-add", {
  params: { project: text(true), host: text(true) },
});

const role = family("role");

export const roleGrant = role.act("grant", {
  params: { principal: text(), role: text(), label: text() },
});
export const roleRevoke = role.act("revoke", { params: { principal: text() } });

const schedule = family("schedule");

export const scheduleAdd = schedule.act("add", {
  params: {
    name: text(true),
    task: text(true),
    session: text(),
    agent: text(),
    every: text(),
    cron: text(),
  },
});
export const schedulePause = schedule.act("pause", { params: { name: text(true) } });
export const scheduleResume = schedule.act("resume", { params: { name: text(true) } });
export const scheduleRun = schedule.act("run", { params: { name: text(true) } });
export const scheduleRemove = schedule.act("rm", { params: { name: text(true) } });

const service = family("service");

export const serviceRestart = service.act("restart");
export const serviceUpdate = service.act("update");

export const modelsRefresh = family("models").act("refresh");

export const setLang = family("set").act("lang", { params: { lang: text() } });

const vault = family("vault");

export const vaultRemove = vault.act("rm", { params: { name: text(true) } });
export const vaultRotate = vault.act("rotate");
export const vaultSet = vault.act("set", { params: { name: text(true) } });
