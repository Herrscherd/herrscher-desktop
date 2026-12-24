import { family, flag, list, number, text } from "./declare";

const agent = family("agent");

export const agentList = agent.read("list", { json: true });
export const agentShow = agent.read("show", { json: true, params: { name: text(true) } });
export const agentCreate = agent.act("create", {
  params: {
    name: text(true),
    soul: text(),
    backend: text(),
    host: text(),
    tags: list(),
  },
});
export const agentRename = agent.act("rename", {
  params: { name: text(true), "new-name": text(true) },
});
export const agentSetBudget = agent.act("set-budget", {
  params: { name: text(true), "session-cost": number() },
});
export const agentSetDefault = agent.act("set-default", { params: { name: text() } });
export const agentSetReply = agent.act("set-reply", {
  params: { name: text(), rule: text() },
});
export const agentSetSoul = agent.act("set-soul", {
  params: { name: text(true), soul: text(true) },
});

export const agentFieldVerbs = {
  description: agent.act("set-description", { params: { name: text(true), value: text(true) } }),
  color: agent.act("set-color", { params: { name: text(true), value: text(true) } }),
  avatar: agent.act("set-avatar", { params: { name: text(true), value: text(true) } }),
  language: agent.act("set-language", { params: { name: text(true), value: text(true) } }),
  tags: agent.act("set-tags", { params: { name: text(true), value: text(true) } }),
  model: agent.act("set-model", { params: { name: text(true), value: text(true) } }),
  host: agent.act("set-host", { params: { name: text(true), value: text(true) } }),
  account: agent.act("set-account", { params: { name: text(true), value: text(true) } }),
  accountFallback: agent.act("set-fallback", { params: { name: text(true), value: text(true) } }),
  fallbackModel: agent.act("set-fallback", { params: { name: text(true), value: text(true) } }),
} as const;

const approve = family("approve");

export const approveList = approve.read("list", { json: true });
export const approveGranted = approve.read("granted", { json: true });
export const approveRules = approve.read("rules", {
  json: true,
  params: { session: text() },
});
export const approveAllow = approve.act("allow", {
  params: { id: text(), session: flag(), always: flag() },
});
export const approveDeny = approve.act("deny", { params: { id: text(), reason: text() } });
export const approveRule = approve.act("rule", {
  params: { rule: text(), rm: text(), session: text() },
});
export const approveDefaultsRead = approve.read("defaults", { json: true });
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

const project = family("project");

export const projectList = project.read("list", { json: true });

const config = family("config");

export const configGet = config.read("get", { params: { key: text() } });
export const configSet = config.act("set", {
  params: { key: text(true), value: text(true) },
});

const connection = family("connection");

export const connectionList = connection.read("list", {
  json: true,
  params: { shared: flag() },
});
export const connectionLog = connection.read("log", {
  json: true,
  params: { ref: text(), limit: number(), group: flag() },
});
export const connectionUnshare = connection.act("unshare", {
  operands: ["connection", "target"] as const,
});

export const deviceList = family("device").read("list", { json: true });

const env = family("env");

export const envGet = env.read("get", { params: { key: text() } });
export const envSet = env.act("set", { params: { key: text(true), value: text(true) } });

export const health = family("health").read("", { json: true });

const host = family("host");

export const hostList = host.read("list", { json: true });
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
export const hostRemove = host.act("rm", { params: { name: text() } });
export const hostTrust = host.act("trust", {
  params: { name: text(), "host-key": text() },
});

const mcp = family("mcp");

export const mcpList = mcp.read("list", { json: true });
export const mcpWeight = mcp.read("weight", {
  json: true,
  params: { agent: text(true) },
});
export const mcpAdd = mcp.act("add", {
  params: { name: text(), command: text(), args: text(), url: text() },
});
export const mcpImport = mcp.act("import", {
  params: { from: text(true), "trust-tracked": flag() },
});
export const mcpConnect = mcp.act("connect", { params: { name: text() } });
export const mcpRule = mcp.act("rule", {
  params: { name: text(), tool: text(), rule: text() },
});
export const mcpEnable = mcp.act("enable", {
  params: { name: text(), agent: text(), default: flag() },
});
export const mcpDisable = mcp.act("disable", {
  params: { name: text(), agent: text(), default: flag() },
});

export const memorySearch = family("memory").read("search", {
  params: { text: text(true) },
});

export const modelsList = family("models").read("list", { json: true });

export const skillList = family("skill").read("list", { json: true });

export const scheduleList = family("schedule").read("list", { json: true });

const sessions = family("session");
const session = sessions.with({ params: { name: text(true) } });
const sessionPr = session.with({ segment: "pr" });

export const sessionList = sessions.read("list", { json: true });
export const sessionOverview = sessions.read("overview");
export const sessionInfo = sessions.read("info");
export const sessionCreate = sessions.act("create", {
  params: {
    name: text(true),
    project: text(),
    base: text(),
    model: text(),
    vendor: text(),
    effort: text(),
    account: text(),
    agent: text(),
    approvals: text(),
    shared: flag(),
    host: text(),
    gateways: list(),
    "cost-cap": text(),
  },
});
export const sessionFollow = session.act("follow", {
  params: { gateway: text(true), mode: text(), level: text() },
});
export const sessionUnfollow = session.act("unfollow", {
  params: { gateway: text(true) },
});
export const sessionMove = session.act("move", { params: { host: text(true) } });
export const sessionResume = session.act("resume");
export const sessionArchive = session.act("archive");
export const sessionInterrupt = session.act("interrupt");
export const sessionSetAccount = session.act("set-account", {
  params: { profile: text() },
});
export const sessionSetBudget = session.act("set-budget", {
  params: { "cost-cap": number() },
});
export const sessionChanges = session.read("changes", {
  json: true,
  params: { summary: flag() },
});
export const sessionCommits = session.read("commits", { json: true });
export const sessionGit = session.read("git", { json: true });
export const sessionCommit = session.act("commit", {
  params: { message: text(true), all: flag() },
});
export const sessionPush = session.act("push");
export const sessionRevert = session.act("revert", {
  params: { path: text(true), hash: text(true) },
});
export const sessionSend = session.act("send", { params: { text: text(true) } });

export const prShow = sessionPr.read("show", { json: true });
export const prStatus = sessionPr.read("status", { json: true });
export const prChecks = sessionPr.read("checks", { json: true });
export const prComments = sessionPr.read("comments", { json: true });
export const prReply = sessionPr.act("reply", {
  params: { thread: text(true), body: text(true) },
});
export const prResolve = sessionPr.act("resolve", { params: { thread: text(true) } });
export const prOpen = sessionPr.act("open", { params: { title: text(true) } });
export const prReady = sessionPr.act("ready");

export const uiContributions = family("ui").read("contributions", { json: true });
export const uiCatalog = family("ui").read("catalog", { json: true });

const uiApps = family("ui apps");

export const uiAppsList = uiApps.read("list", { json: true });
export const uiAppsGet = uiApps.read("get", {
  json: true,
  params: { id: text(true) },
});
export const uiAppsSet = uiApps.act("set", {
  params: { id: text(true), app: text(true), "if-revision": text() },
});
export const uiAppsDelete = uiApps.act("delete", {
  params: { id: text(true), "if-revision": text() },
});

const uiPrefs = family("ui prefs");

export const uiPrefsGet = uiPrefs.read("get", {
  json: true,
  params: { revision: flag() },
});
export const uiPrefsSet = uiPrefs.act("set", {
  params: { profile: text(true), "if-revision": text() },
});
export const uiPrefsReset = uiPrefs.act("reset", { params: { "if-revision": text() } });

export const usageLimits = family("usage").read("", { json: true });
export const usageSpend = family("usage").read("", { params: { range: text() } });
export const usageRangeJson = family("usage").read("", {
  json: true,
  params: { range: text() },
});

const worktree = family("worktree");

export const worktreeList = worktree.read("list", { json: true });
export const worktreeBranches = worktree.read("branches", {
  json: true,
  params: { project: text(true), repo: text() },
});
export const worktreeDeleteBranch = worktree.act("delete-branch", {
  params: { project: text(true), repo: text(), branch: text(true) },
});
export const worktreeRemove = worktree.act("remove", {
  params: { repo: text(true), name: text(true), instance: text(true), force: flag() },
});

const settings = family("settings");

export const settingsDescribe = settings.read("describe", {
  json: true,
  params: { plugin: text() },
});
export const settingsGet = settings.read("get", {
  json: true,
  params: { plugin: text() },
});
export const settingsSet = settings.act("set", {
  params: { plugin: text(true), key: text(true), value: text() },
});

export const whoami = family("whoami").read("", { json: true });

export const commandsList = family("commands").read("", { json: true });
