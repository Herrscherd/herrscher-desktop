import rinFirst from "../../../design/maquettes/img/rin1.png?inline";
import rinSecond from "../../../design/maquettes/img/rin2.png?inline";
import rinThird from "../../../design/maquettes/img/rin3.png?inline";
import rinFourth from "../../../design/maquettes/img/rin4.png?inline";
import {
  type AgentStudio,
  avatarContentCall,
  avatarTriesCall,
  avatarVersionsCall,
  bareStudio,
  sharedSoulsCall,
  soulTemplatesCall,
} from "../model/agentStudio";
import type { AvatarFrame } from "../model/avatarFrame";
import type { SessionRow } from "../protocol/types";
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

const soulTemplates = [
  "Relectrice",
  "Relecteur",
  "Rédactrice",
  "Testeur",
  "Architecte",
  "Veilleur",
  "Artiste",
  "Support",
].map((name) => ({ name, soul: "" }));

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
  verb(["soul", "shared"], "lister les âmes partagées"),
  verb(["soul", "templates"], "lister les modèles d’âmes"),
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

export function agentProfileScreen(basis: AgentProfileBasis): FixtureScreen {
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
    botIdentities: [{ gateway: "discord", handle: agent, push: true, renamesPerHour: 2 }],
  };
  return {
    kind: "view",
    view: "agents",
    nowMs: Date.parse("2026-12-16T14:03:00Z"),
    overlay: {
      agent,
      agentDraft: { avatar: draftImage, description: draftDescription, color: basis.color },
    },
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
      ...replyTo(sharedSoulsCall, [{ name: "USER.md" }]),
      ...replyTo(soulTemplatesCall, soulTemplates),
      ...contentReplies(),
    },
  };
}
