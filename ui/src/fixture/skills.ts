import { skillProjectionsCall, skillProjectionsPath } from "../model/skillPaths";
import { storedColors } from "./agentProfile";
import { replyTo } from "./calls";
import { daysAgo } from "./clock";
import { verb } from "./daemonVerbs";

const organisation = "vsk";
const followedRepo = "vskstudio/skills";
const bookSkill = "rust-book";
const conditionFile = "Cargo.toml";

export const skillVerbs = [
  verb(skillProjectionsPath, "dire comment chaque provider reçoit les skills"),
];

const skillAgentNames = ["Companion", "Rin", "Pixel", "Neublox", "Veille", "Archiviste"];

const skillAgents = [
  { name: "Companion", tags: [], backend: "claude", color: storedColors.companion, default: true },
  { name: "Rin", tags: [], backend: "claude", color: storedColors.creationRin },
  { name: "Pixel", tags: [], backend: "claude", color: storedColors.veille },
  { name: "Neublox", tags: [], backend: "codex", color: storedColors.neublox },
  { name: "Veille", tags: [], backend: "claude", color: storedColors.pixel },
  { name: "Archiviste", tags: [], backend: "codex", color: storedColors.companion },
];

interface DemoSkill {
  name: string;
  owner: string;
  description?: string;
  version?: number;
  tokens?: number;
  uses?: object[];
  source?: string;
  extra?: object;
}

function usedBy(...agents: string[]): object[] {
  return agents.map((agent) => ({ agent }));
}

function librarySkill({
  name,
  owner,
  description = "",
  version = 1,
  tokens = 60,
  uses = [],
  source = "created",
  extra = {},
}: DemoSkill) {
  return {
    name,
    label: name,
    origin: "library",
    approved: true,
    scope: "shared",
    description,
    version: String(version),
    menuTokens: tokens,
    path: `skills/${name}`,
    offered: false,
    owner,
    source,
    uses,
    copies: [],
    edits: [],
    ...extra,
  };
}

const fromRepo = { provenance: { kind: "repo", name: followedRepo, ref: "main" } };

const rustBook = librarySkill({
  name: bookSkill,
  owner: `org:${organisation}`,
  description: "Le livre maison pour écrire, relire et refactorer du Rust.",
  version: 14,
  tokens: 96,
  uses: [{ condition: conditionFile }, ...usedBy("Companion", "Rin", "Neublox", "Veille")],
  source: "repo",
  extra: { ...fromRepo, sign: { initials: "RS", hue: "amber" }, path: "" },
});

const locatedBook = { ...rustBook, path: `skills/${bookSkill}`, lastSeen: daysAgo(1) };

const readOnlySkill = librarySkill({
  name: "pixellab-pro",
  owner: "me",
  description: "Générer du pixel art en grand format.",
  version: 2,
  tokens: 88,
  uses: usedBy("Pixel"),
  source: "plugin",
  extra: {
    sign: { initials: "PX", hue: "violet" },
    provenance: { kind: "plugin", name: "herrscher-pixellab-backend" },
  },
});

function learnedSkill(label: string, agent: string, project: string, description: string) {
  return {
    name: `agents/${agent}/skills/${label}`,
    label,
    origin: "learned",
    state: "active",
    approved: true,
    scope: agent,
    agents: [agent],
    description,
    menuTokens: 61,
    path: `agents/${agent}/skills/${label}`,
    offered: true,
    provenance: { kind: "memory", name: project },
    sign: { initials: "BF", hue: "fuchsia" },
  };
}

const shelvedSkills = [
  rustBook,
  librarySkill({
    name: "8axesreview",
    owner: `org:${organisation}`,
    description: "Relire une branche sur huit axes avant la fusion.",
    version: 9,
    tokens: 110,
    uses: usedBy(...skillAgentNames),
    extra: { sign: { hue: "blue" } },
  }),
  librarySkill({
    name: "herrscher-release",
    owner: "project:herrscher",
    description: "Publier une version et ses binaires.",
    version: 3,
    tokens: 74,
    uses: usedBy("Companion"),
    extra: {
      sign: { hue: "green" },
      copies: [
        {
          name: "herrscher-release",
          root: "~/.claude/skills",
          path: "~/.claude/skills/herrscher-release",
          state: "diverged",
          host: "white",
        },
      ],
    },
  }),
  readOnlySkill,
  librarySkill({
    name: "deploy-ganyu",
    owner: "me",
    description: "Déployer le serveur personnel.",
    tokens: 52,
    extra: { sign: { hue: "neutral" }, everShared: false },
  }),
  learnedSkill("backfill-sans-notif", "Rin", "neublox", "Remplir des lignes sans rien envoyer."),
  ...[
    "craft-book",
    "go-book",
    "java-book",
    "php-book",
    "test-audit-org",
    "rgpd-audit",
    "pr-job",
  ].map((name) =>
    librarySkill({ name, owner: `org:${organisation}`, uses: usedBy("Companion", "Rin") }),
  ),
  ...[
    ["contrats", "herrscher"],
    ["passerelles", "herrscher"],
    ["donnees-joueurs", "neublox"],
    ["studio-roblox", "neublox"],
    ["cartes", "neublox"],
  ].map(([name = "", project]) => librarySkill({ name, owner: `project:${project}` })),
  ...["notes-de-veille", "factures", "voyages"].map((name) => librarySkill({ name, owner: "me" })),
  learnedSkill("relance-ci", "Companion", "herrscher", "Relancer une CI instable connue."),
  learnedSkill("palette-sombre", "Pixel", "neublox", "Choisir une palette lisible la nuit."),
  learnedSkill("tri-des-flux", "Veille", "herrscher", "Trier les flux du matin."),
];

const bookProposal = {
  skill: bookSkill,
  id: 1,
  base: 14,
  author: "local",
  agent: "Rin",
  session: "vogt #1036",
  at: daysAgo(1),
  note: "",
  origin: "agent",
  status: "pending",
};

const added = (...texts: string[]) => texts.map((text) => ({ op: "+", text }));

const bookChange = {
  ...bookProposal,
  current: 14,
  checks: ["frontmatter", "secrets", "links"],
  files: [
    {
      file: "references/build.md",
      section: "Plafond mémoire",
      state: "modified",
      binary: false,
      lines: [
        { op: " ", text: "Un build de vogt passe sous MemoryMax." },
        { op: "-", text: "Plafond : 6G pour tout build." },
        ...added(
          "Plafond : 8G quand le build compile vogt-interface-generated.",
          "Un seul build lourd à la fois.",
        ),
        { op: "~", text: "" },
        { op: "-", text: "Relancer un build tué." },
        ...added(
          "Un build tué se lit, il ne se relance pas.",
          "Le code de sortie 137 désigne le plafond.",
          "Chercher la caisse qui explose avec cargo build --timings.",
          "Découper la caisse avant de monter le plafond.",
          "Un test passe sous le même plafond que le build.",
          "Un clippy compte comme un build.",
        ),
      ],
      truncated: false,
    },
    {
      file: "SKILL.md",
      state: "modified",
      binary: false,
      lines: [
        { op: "-", text: "Voir references/build.md pour compiler." },
        ...added(
          "Lire references/build.md avant tout build.",
          "",
          "- le plafond dépend de la caisse compilée",
          "- un seul build à la fois",
          "- un build tué s’explique",
          "- clippy et tests suivent la même règle",
        ),
      ],
      truncated: false,
    },
  ],
};

const bookSheet = {
  name: bookSkill,
  owner: `org:${organisation}`,
  source: "repo",
  version: 14,
  description: "Le livre maison pour écrire, relire et refactorer du Rust.",
  files: ["SKILL.md", "references/build.md", "references/errors.md"],
  menuTokens: 96,
  openTokens: 4100,
  body: "# Le livre Rust\n\n1. Typer les erreurs.\n2. Lire <b>references/build.md</b> avant un build.\n",
};

const bookVersions = [
  { number: 14, at: "2026-11-29T12:00:00Z", author: "Shan", note: "erreurs typées" },
  { number: 13, at: "2026-11-12T12:00:00Z", author: "Companion", note: "références découpées" },
  { number: 12, at: "2026-10-30T12:00:00Z", author: "Shan", note: "" },
];

const skillUsage = {
  days: 7,
  skills: [
    {
      name: bookSkill,
      menuTokens: 96,
      openTokens: 4100,
      openings: 43,
      agents: [
        { key: "Companion", count: 31 },
        { key: "Rin", count: 12 },
      ],
    },
  ],
  weights: [{ menuTokens: 2400 }, { agent: "Companion", menuTokens: 2900 }],
};

function foundSkill(name: string, root: string, state = "absent", project = "") {
  return { name, root, state, shipped: false, ...(project === "" ? {} : { project }) };
}

const userRoot = "~/.claude/skills";
const projectRoot = ".claude/skills";

const foundSkills = [
  foundSkill("ui-polish", userRoot),
  foundSkill("test-audit", userRoot),
  foundSkill("dctl", projectRoot, "absent", "neublox"),
  foundSkill("seo-audit", projectRoot, "absent", "neublox"),
  foundSkill(bookSkill, userRoot, "same"),
];

const skillRepo = {
  id: 1,
  origin: `https://github.com/${followedRepo}`,
  ref: "main",
  path: "",
  owner: `org:${organisation}`,
  checked: daysAgo(1),
};

const followReport = {
  ...skillRepo,
  id: 0,
  origin: "vskstudio/outils",
  announced: ["lighthouse", "changelog"],
  unchanged: [],
  refused: [{ name: "brouillon", code: "frontmatter", reason: "frontmatter illisible" }],
};

const skillProjections = [
  { provider: "claude", name: "Claude", initials: "C", color: "#d97757", mode: "native" },
  { provider: "codex", name: "Codex", initials: "O", color: "#f5f5f5", mode: "relayed" },
  { provider: "cursor", name: "Cursor", initials: "Cu", color: "#edecec", mode: "relayed" },
];

function activated(line: string, ended = false) {
  return {
    [`skill activate --name=${bookSkill} ${line} --json`]: JSON.stringify({
      name: bookSkill,
      no_longer_inherits: ended,
    }),
  };
}

function recordReplies(skills: readonly DemoRow[]) {
  return Object.fromEntries(
    skills
      .filter((skill) => skill.origin === "library")
      .flatMap(({ name }) => [
        [
          `skill show ${name} --json`,
          JSON.stringify(name === bookSkill ? bookSheet : { name, body: `# ${name}\n`, files: [] }),
        ],
        [
          `skill versions ${name} --json`,
          JSON.stringify(name === bookSkill ? bookVersions : bookVersions.slice(2)),
        ],
      ]),
  );
}

interface DemoRow {
  name: string;
  origin: string;
  [field: string]: unknown;
}

export interface SkillDemo {
  skills?: readonly DemoRow[];
  proposals?: readonly object[];
  found?: readonly object[];
  projected?: boolean;
  usage?: object;
}

export function skillReplies({
  skills = shelvedSkills,
  proposals = [bookProposal, { ...bookProposal, skill: "craft-book", base: 1, session: "" }],
  found = foundSkills,
  projected = true,
  usage = skillUsage,
}: SkillDemo = {}): Record<string, string> {
  return {
    "agent list --json": JSON.stringify(skillAgents),
    "whoami --json": JSON.stringify({
      name: "Shan",
      person: "local",
      personName: "Shan",
      role: "owner",
      organisations: [organisation],
    }),
    "project list --json": JSON.stringify([
      { name: "herrscher", root: "/w/herrscher" },
      { name: "neublox", root: "/w/neublox" },
    ]),
    "skill list --json": JSON.stringify(skills),
    "skill proposals --json": JSON.stringify({ proposals, unreadable: null }),
    "skill usage --days=7 --json": JSON.stringify(usage),
    "skill import --json": JSON.stringify(found),
    "skill repo list --json": JSON.stringify([skillRepo]),
    "skill repo follow vskstudio/outils --owner=me --json": JSON.stringify(followReport),
    "skill repo follow vskstudio/outils --owner=me --yes --json": JSON.stringify({
      ...followReport,
      announced: [],
      created: followReport.announced,
    }),
    "skill repo check 1 --json": JSON.stringify([{ ...skillRepo, unchanged: [bookSkill] }]),
    [`skill proposal ${bookSkill} 1 --json`]: JSON.stringify(bookChange),
    "skill proposal craft-book 1 --json": JSON.stringify({
      ...bookChange,
      skill: "craft-book",
      current: 1,
    }),
    ...recordReplies(skills),
    ...activated("--agent=Pixel"),
    ...activated("--agent=Companion --off", true),
    ...activated("--default --off"),
    ...activated(`--default --when=${conditionFile}`),
    ...(projected ? replyTo(skillProjectionsCall, skillProjections) : {}),
  };
}

function learnedSkillAwaiting() {
  return {
    ...learnedSkill("relance-ci", "Companion", "herrscher", "Relancer une CI instable connue."),
    approved: false,
  };
}

export const emptySkillDemo: SkillDemo = {
  skills: [],
  proposals: [],
  found: [],
  usage: { days: 7, skills: [] },
};
export const settledSkillDemo: SkillDemo = {
  skills: [locatedBook, ...shelvedSkills.slice(1)],
  proposals: [],
  projected: false,
};
export const readOnlySkillDemo: SkillDemo = { skills: [readOnlySkill], proposals: [] };
export const unreadableSkillDemo: SkillDemo = {
  skills: [{ ...rustBook, unreadable: true, menuTokens: undefined }, learnedSkillAwaiting()],
  proposals: [],
};
