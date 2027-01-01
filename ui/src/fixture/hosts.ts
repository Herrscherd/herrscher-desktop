import { hostLimitsPath } from "../model/hostLimits";
import { hostPlacementPath } from "../model/hostPlacement";
import { secondsAgo } from "./clock";
import { verb, verbParam } from "./daemonVerbs";

const gibibyte = 1024 ** 3;
const measuredAt = secondsAgo(20);

export const settingsLocalHost = {
  name: "local",
  local: true,
  system: "arch linux",
  guards: ["earlyoom"],
  load: 6.08,
  loadat: measuredAt,
  cores: 16,
  memorybytes: 32 * gibibyte,
  memoryusedbytes: 20.48 * gibibyte,
  resourcesat: measuredAt,
  sessions: 5,
  maxsessions: 6,
  providers: ["claude", "codex", "grok"],
  limits: {
    toolmemorybytes: 6 * gibibyte,
    projects: [{ project: "vogt", memorybytes: 8 * gibibyte }],
    oneheavytool: true,
    onkilled: "warn",
  },
};

const buildHost = {
  name: "build1",
  ssh: "deploy@build1",
  workspace: "/srv/herrscher",
  transports: ["ssh", "tailscale"],
  load: 22.72,
  loadat: measuredAt,
  cores: 32,
  memorybytes: 64 * gibibyte,
  memoryusedbytes: 30.72 * gibibyte,
  resourcesat: measuredAt,
  reachable: true,
  reachableat: measuredAt,
  sessions: 2,
  maxsessions: 4,
  whenfull: "refuse",
  projects: ["vogt"],
  providers: ["claude", "codex"],
  limits: { toolmemorybytes: 16 * gibibyte, projects: [], oneheavytool: false, onkilled: "warn" },
};

const ephemeralHost = {
  name: "runner-eu",
  ssh: "",
  workspace: "/workspace",
  container: true,
  disposable: true,
  ephemeral: true,
  cores: 8,
  memorybytes: 16 * gibibyte,
  hourlyprice: { amount: "0.31", currency: "USD" },
  startseconds: 40,
  startable: true,
  sessions: 0,
  maxsessions: 2,
  whenfull: "refuse",
  providers: ["claude"],
  limits: { toolmemorybytes: 4 * gibibyte, projects: [], oneheavytool: true, onkilled: "warn" },
};

export const settingsHosts = [settingsLocalHost, buildHost, ephemeralHost];

export const unreachableHosts = [
  settingsLocalHost,
  { ...buildHost, reachable: false, load: undefined, memoryusedbytes: undefined },
  { ...ephemeralHost, startable: false, keychanged: "SHA256:tKq9Zr3mVb7xWc2nLp8sYd4fGh6jUa1e" },
];

export const plainHosts = [settingsLocalHost, buildHost, ephemeralHost].map(
  ({ limits, providers, ...host }) => ({
    ...host,
    maxsessions: "local" in host ? undefined : host.maxsessions,
    system: undefined,
    guards: undefined,
    transports: undefined,
    container: undefined,
    disposable: undefined,
  }),
);

export const unruledProjects = [
  { name: "vogt", abbrev: "VG", repos: [] },
  { name: "neublox", abbrev: "NB", repos: [] },
  { name: "herrscher", abbrev: "HR", repos: [] },
];

const hostOfProject: Record<string, string[]> = { vogt: ["build1"], neublox: ["runner-eu"] };

export const ruledProjects = unruledProjects.map((project) => ({
  ...project,
  hosts: hostOfProject[project.name] ?? [],
}));

export const hostPlacement = { defaulthost: "local", move: "ask" };

export const hostVerbs = [
  verb(hostPlacementPath, "Choix de l'hôte d'une session", [
    verbParam("default-host", "hôte par défaut", false, true),
    verbParam("move", "déplacement d'une session en cours", false, true),
  ]),
  verb(hostLimitsPath, "Plafonds d'un hôte", [
    verbParam("name", "hôte", true),
    verbParam("tool-memory", "plafond mémoire par outil, en octets", false, true),
    verbParam("one-heavy-tool", "un seul outil lourd à la fois", false, true),
    verbParam("on-killed", "process tué par le plafond", false, true),
  ]),
];

export const hostDiscoverReply = {
  candidates: [
    {
      name: "nas",
      address: "192.168.1.20",
      route: "lan",
      fingerprint: "SHA256:Yd4fGh6jUa1etKq9Zr3mVb7xWc2nLp8s",
    },
    {
      name: "build2",
      address: "build2.tailnet.ts.net",
      route: "tailnet",
      fingerprint: "SHA256:Lp8sYd4fGh6jUa1etKq9Zr3mVb7xWc2n",
      ssh_target: "deploy@build2",
    },
  ],
  unavailable: [{ source: "ssh", reason: "timeout" }],
};

export const hostAccountsReply = [
  {
    host: "build1",
    accounts: [
      { vendor: "claude", name: "Serveur", state: "connected", status: "unavailable" },
      { vendor: "codex", name: "Atelier", state: "disconnected", status: "unavailable" },
    ],
  },
];

export const hostKeyReply = "SHA256:Lp8sYd4fGh6jUa1etKq9Zr3mVb7xWc2n";

export const hostCheckReply = "build1 répond, 32 cœurs, 64 Go";
