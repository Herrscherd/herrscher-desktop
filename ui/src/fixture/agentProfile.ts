import rinFirst from "../../../design/maquettes/img/rin1.png?inline";
import rinSecond from "../../../design/maquettes/img/rin2.png?inline";
import rinThird from "../../../design/maquettes/img/rin3.png?inline";
import rinFourth from "../../../design/maquettes/img/rin4.png?inline";
import { agentCreationPlan, emptyAgentDraft } from "../model/agentCreation";
import {
  type AgentStudio,
  avatarContentCall,
  avatarTriesCall,
  avatarVersionsCall,
  bareStudio,
  sharedSoulsCall,
  soulHistoryCall,
  soulTemplatesCall,
} from "../model/agentStudio";
import type { AvatarFrame } from "../model/avatarFrame";
import type { FixtureOverlay } from "../model/fixtureOverlay";
import type { SessionRow } from "../protocol/types";
import { argvOfCall } from "../verbs/call";
import { lineOf, replyTo } from "./calls";
import { verb, verbParam } from "./daemonVerbs";
import type { FixtureScreen } from "./screens";

type Replies = Record<string, string>;

export interface AgentProfileBasis {
  sessionReplies: (rows: SessionRow[]) => Replies;
  sessionOf: (name: string, agent: string, pullRequest: number | null) => SessionRow;
  profile: object;
  color: string;
  person: object;
  health: object;
  approvals: readonly object[];
  contributions: readonly object[];
  replies: Replies;
}

export const storedColors = {
  companion: "#e5e5e5",
  rin: "#fca5a5",
  neublox: "#86efac",
  pixel: "#fcd34d",
  veille: "#93c5fd",
  creationRin: "#f0abfc",
};

const agent = "Rin";
const savedImage = "rin-0.png";
const draftImage = "rin.png";
const organisation = "VSK Studio";
const savedDescription = "relectrice, duo des PR";
const draftDescription = "relit les PR, duo de Companion et Neublox";
const savedFrame: AvatarFrame = { zoom: 115, turn: 0, x: 0, y: 0 };
const contentStudio: AgentStudio = { ...bareStudio, announced: new Set(["content"]) };
const pngHead = "data:image/png;base64,";

const images: Record<string, string> = {
  [savedImage]: rinFirst,
  [draftImage]: rinFirst,
  "rin-2.png": rinSecond,
  "rin-3.png": rinThird,
  "rin-4.png": rinFourth,
};

const tries = {
  prompt: "Relectrice, cheveux roses, lunettes rondes, fond prune, 16 px",
  agent: "Pixel",
  generator: "pixellab",
  cost: 0.02,
  tries: [draftImage, "rin-2.png", "rin-3.png", "rin-4.png"],
};

const versions = [
  { value: savedImage, createdAt: "2026-12-02T09:12:00Z" },
  { value: "rin-3.png", createdAt: "2026-11-18T16:40:00Z" },
  { value: "rin-4.png", createdAt: "2026-11-04T10:05:00Z" },
];

const startingSouls = [
  {
    name: "Companion",
    soul: "",
    description: "Le défaut de herrscher, durable et prudent.",
    icon: "feather",
  },
  {
    name: "Relecteur",
    soul: "# Relecteur\n\nTu lis les diffs, tu ne pousses jamais.",
    description: "Lit les diffs, ne pousse jamais.",
    icon: "git-pull-request",
  },
  {
    name: "Artiste",
    soul: "# Artiste\n\nTu génères, tries et ranges les images.",
    description: "Génère, trie et range les images.",
    icon: "image",
    tags: ["art"],
  },
  {
    name: "Vide",
    soul: "# Nouvel agent",
    description: "Une page blanche, à toi d’écrire.",
    icon: "circle-dashed",
  },
].map((template) => ({ ...template, starter: true }));

const furtherSouls = ["Relectrice", "Rédactrice", "Testeur", "Architecte"].map((name) => ({
  name,
  soul: `# ${name}`,
}));

const soulTemplates = [...startingSouls, ...furtherSouls];

const draftSoul = `# Rin

Tu relis le travail des autres agents avant qu’il parte en PR.
Tu parles à Shan en français, sans détour.

## Ton
Directe et brève. Un constat, sa preuve, la correction.

## Ce que tu fais
- Tu lis le diff entier, jamais un résumé.
- Tu cites le fichier et la ligne de chaque constat.
- Tu classes : bloquant, à corriger, à discuter.
- Tu relances les tests avant de dire que c’est vert.

## Ce que tu ne fais pas
- Tu ne pousses jamais de commit.
- Tu ne fusionnes rien sans l’accord de Shan.`;

const savedSoul = draftSoul
  .replace("Tu parles à Shan en français, sans détour.", "Tu parles à Shan en français.")
  .replace(
    "- Tu relances les tests avant de dire que c’est vert.",
    "- Tu relances les tests avant de conclure.",
  );

const sharedSoul = `Shan, développeur, VSK Studio.
Réponses en français, sans tiret long.
Aucun commentaire dans le code.`;

const soulVersions = [
  { soul: savedSoul, createdAt: "2026-12-02T09:20:00Z" },
  {
    soul: savedSoul.replace("Directe et brève.", "Directe."),
    createdAt: "2026-11-18T16:45:00Z",
  },
];

const soulFacts = {
  soul: savedSoul,
  model: "grok-4",
  fallbackVendor: "claude",
  fallbackModel: "claude-sonnet-5-5",
  host: "build1",
  sessionCostBudget: 3,
  soulSessions: [{ name: "inventaire-protocole", title: "Inventaire du protocole" }],
  delivered: [
    { path: ".claude/CLAUDE.md", source: "SOUL.md", includes: ["@USER.md"] },
    { path: "AGENTS.md", source: "SOUL.md", readers: ["codex", "grok"] },
    { path: ".mcp.json", servers: 3 },
    { path: ".claude/settings.json", permission: "acceptEdits" },
  ],
  reviews: ["Companion", "Neublox"],
};

const agents = [
  {
    name: "Companion",
    backend: "claude",
    color: storedColors.companion,
    description: "l’âme par défaut de herrscher",
  },
  {
    name: agent,
    backend: "grok",
    description: savedDescription,
    tags: ["relectrice"],
    avatar: savedImage,
    avatarFrame: savedFrame,
    tokens: { discord: true },
  },
  {
    name: "Neublox",
    backend: "claude",
    color: storedColors.neublox,
    description: "studio Roblox, MCP neublox",
  },
  {
    name: "Pixel",
    backend: "claude",
    color: storedColors.pixel,
    description: "art génératif, banque d’images",
    tokens: { telegram: true },
  },
  {
    name: "Veille",
    backend: "codex",
    color: storedColors.veille,
    description: "tâches planifiées, résumé du matin",
  },
];

const schedules = [
  {
    name: "resume-du-matin",
    session: "",
    agent: "Veille",
    every: "",
    cron: "0 8 * * *",
    paused: false,
  },
];

const mcpServers = ["github", "context7", "neublox"].map((name) => ({
  name,
  transport: "stdio",
  command: name,
  args: [],
  status: "connected",
}));

const creationServers = [
  {
    name: "imagebank",
    description: "chercher, regarder, ajouter et annoter les images",
    default_use: true,
  },
  {
    name: "pixellab",
    description: "générer des sprites jusqu’à 256 px",
    default_use: true,
  },
  { name: "github", description: "issues et PR de Herrscherd", default_use: false },
].map((server) => ({
  ...server,
  transport: "stdio",
  command: server.name,
  args: [],
  status: "connected",
}));

const creationHosts = [
  {
    name: "local",
    local: true,
    reachable: true,
    allprojects: true,
    whenfull: "refuse",
    nearimages: true,
  },
  {
    name: "build1",
    local: false,
    ssh: "build1",
    reachable: true,
    allprojects: true,
    whenfull: "refuse",
  },
];

const skills = [
  { name: "go-book", agents: [], description: "Règles de la maison pour le code Go" },
  {
    name: "test-audit",
    agents: [],
    description: "Garder les tests qui prouvent quelque chose",
  },
].map((skill) => ({
  ...skill,
  label: skill.name,
  origin: "installed",
  state: "active",
  approved: true,
  path: `skills/${skill.name}`,
}));

const nameParam = verbParam("name", "nom de l’agent", true);
const valueParam = verbParam("value", "nouvelle valeur", true);

const verbs = [
  verb(["agent", "avatar", "content"], "lire une image d’agent", [valueParam]),
  verb(["agent", "avatar", "frame"], "recadrer l’image d’un agent", [nameParam]),
  verb(["agent", "avatar", "tries"], "lister les derniers essais d’image", [nameParam]),
  verb(["agent", "avatar", "generate"], "générer des essais d’image", [
    nameParam,
    verbParam("prompt", "description de l’image", true),
    verbParam("from", "essai à faire varier", false),
  ]),
  verb(["agent", "avatar", "versions"], "lister les images déjà enregistrées", [nameParam]),
  verb(["agent", "avatar", "store"], "déposer un fichier d’image", [
    nameParam,
    verbParam("file", "chemin du fichier", true),
  ]),
  verb(["agent", "set-avatar"], "changer l’image d’un agent", [
    { ...nameParam, Operand: true },
    { ...valueParam, Operand: true },
  ]),
  verb(["agent", "set-visibility"], "choisir qui peut utiliser un agent", [nameParam, valueParam]),
  verb(["agent", "set-bot-identity"], "envoyer l’image et le nom au bot", [
    nameParam,
    verbParam("gateway", "passerelle du bot", true),
    valueParam,
  ]),
  verb(["agent", "create"], "créer un agent", [
    { ...nameParam, Operand: true },
    verbParam("tags", "étiquettes de l’agent", false),
    verbParam("backend", "moteur de l’agent", false),
    verbParam("host", "hôte de l’agent", false),
    verbParam("soul", "texte de l’âme", false),
  ]),
  verb(["agent", "set-bot"], "exposer un agent comme bot d’une passerelle", [
    nameParam,
    verbParam("gateway", "passerelle du bot", true),
    valueParam,
  ]),
  verb(["soul", "shared"], "lister les âmes partagées"),
  verb(["soul", "templates"], "lister les modèles d’âmes"),
  verb(["agent", "set-soul"], "changer l’âme d’un agent", [
    { ...nameParam, Operand: true },
    verbParam("soul", "texte de l’âme", true),
  ]),
  verb(["agent", "soul", "history"], "lister les versions d’une âme", [nameParam]),
  verb(["agent", "soul", "write"], "écrire une âme à partir d’une phrase", [
    verbParam("prompt", "ce que l’âme doit dire", true),
    verbParam("soul", "âme à réécrire", false),
  ]),
  verb(["session", "relaunch"], "relancer une session avec l’âme actuelle de son agent", [
    verbParam("name", "nom de la session", true),
  ]),
  verb(["images", "list"], "lister les banques d’images"),
  verb(["images", "search"], "chercher dans une banque"),
  verb(["images", "content"], "lire une image de la banque"),
];

function contentReplies(): Replies {
  return Object.fromEntries(
    Object.entries(images).flatMap(([value, image]) => {
      const content = JSON.stringify({ format: "png", data: image.slice(pngHead.length) });
      return [null, savedFrame].flatMap((frame) => {
        const call = avatarContentCall(contentStudio, value, frame);
        return call === null ? [] : [[lineOf(call), content]];
      });
    }),
  );
}

interface AgentScene {
  overlay: FixtureOverlay;
  replies?: Replies;
  profile?: object;
}

function agentScreen(basis: AgentProfileBasis, scene: AgentScene): FixtureScreen {
  const profile = {
    ...basis.profile,
    description: savedDescription,
    color: storedColors.rin,
    avatar: savedImage,
    avatarFrame: savedFrame,
    backend: "grok",
    createdAt: "2026-11-04T10:05:00Z",
    sessionCount: 38,
    memoryCount: 41,
    visibility: `org:${organisation}`,
    botIdentities: [
      { gateway: "discord", handle: agent, push: true, renamesPerHour: 2, place: organisation },
    ],
    ...scene.profile,
  };
  return {
    kind: "view",
    view: "agents",
    nowMs: Date.parse("2026-12-16T14:03:00Z"),
    overlay: { agent, ...scene.overlay },
    replies: {
      ...basis.sessionReplies([
        basis.sessionOf("refonte-api", "Companion", 286),
        basis.sessionOf("inventaire-protocole", "Companion", 291),
        basis.sessionOf("schema-draft", "Companion", 294),
        basis.sessionOf("synchro-studio-roblox", "Neublox", null),
      ]),
      ...basis.replies,
      "whoami --json": JSON.stringify({ ...basis.person, organisations: [organisation] }),
      "health --json": JSON.stringify(basis.health),
      "approve list --json": JSON.stringify(basis.approvals),
      "ui contributions --json": JSON.stringify(basis.contributions),
      "commands --json": JSON.stringify(verbs),
      "mcp list --json": JSON.stringify(mcpServers),
      "skill list --json": JSON.stringify(skills),
      "schedule list --json": JSON.stringify(schedules),
      "agent list --json": JSON.stringify(agents),
      "agent show --name=Rin --json": JSON.stringify(profile),
      ...replyTo(avatarTriesCall(agent), tries),
      ...replyTo(avatarVersionsCall(agent), versions),
      ...replyTo(sharedSoulsCall, [{ name: "USER.md", soul: sharedSoul }]),
      ...replyTo(soulTemplatesCall, soulTemplates),
      ...contentReplies(),
      ...scene.replies,
    },
  };
}

export function agentProfileScreen(basis: AgentProfileBasis): FixtureScreen {
  return agentScreen(basis, {
    overlay: {
      agentDraft: { avatar: draftImage, description: draftDescription, color: basis.color },
    },
  });
}

const soulScene = {
  overlay: { agentTab: "soul", agentDraft: { soul: draftSoul } },
  profile: soulFacts,
  replies: replyTo(soulHistoryCall(agent), soulVersions),
} satisfies AgentScene;

export function agentSoulScreen(basis: AgentProfileBasis): FixtureScreen {
  return agentScreen(basis, soulScene);
}

const artist = startingSouls[2];

const createdPixel = agentCreationPlan({
  ...emptyAgentDraft,
  name: "Pixel",
  soul: artist?.soul ?? "",
  tags: artist?.tags ?? [],
  backend: "claude",
}).create;

const lettered = { avatar: "", avatarFrame: undefined, color: storedColors.creationRin };

export function agentCreationScreen(basis: AgentProfileBasis): FixtureScreen {
  return agentScreen(basis, {
    overlay: {
      ...soulScene.overlay,
      newAgent: {
        name: "Pixel",
        color: storedColors.pixel,
        template: "Artiste",
        vendor: "claude",
        model: "claude-sonnet-5-5",
        account: "Personnel",
        gateway: "telegram",
      },
    },
    profile: { ...soulScene.profile, ...lettered },
    replies: {
      ...soulScene.replies,
      "agent list --json": JSON.stringify(
        agents.map((row) => (row.name === agent ? { ...row, ...lettered } : row)),
      ),
      [argvOfCall(createdPixel).join(" ")]: "",
      "mcp list --json": JSON.stringify(creationServers),
      "host list --json": JSON.stringify(creationHosts),
    },
  });
}
