import { memoryPaths } from "../model/memoryPaths";
import { daysAgo } from "./clock";
import { verb, verbParam } from "./daemonVerbs";

const commentsKey = "domain/commentaires";

export const settingsMemories = [
  {
    id: commentsKey,
    kind: "feedback",
    title: "Jamais de commentaire dans le code",
    summary: "Le code se documente par ses noms, sauf directive obligatoire",
    recalls: 214,
    date: daysAgo(3),
  },
  {
    id: "domain/outil-lourd",
    kind: "feedback",
    title: "Un seul outil lourd à la fois",
    summary: "Plafonner chaque build à 6 Go, 8 pour vogt",
    recalls: 96,
    date: daysAgo(1),
  },
  {
    id: "projects/herrscher/fusion",
    kind: "project",
    title: "Fusion sur accord et CI verte",
    summary: "Relecteur OK et CI verte, alors fusion, tag et release",
    recalls: 41,
    date: daysAgo(5),
  },
  {
    id: "users/langue",
    kind: "user",
    title: "Préfère le français",
    summary: "Explications et revues en français",
    recalls: 380,
    date: daysAgo(14),
  },
  {
    id: "projects/herrscher/app-github",
    kind: "reference",
    title: "App GitHub Herrscher",
    summary: "slug herrscher-for-github, device flow",
    recalls: 7,
    date: daysAgo(7),
  },
];

export const settingsMemoryList = {
  memories: settingsMemories,
  total: 142,
  truncated: false,
  globals: 31,
  recalledToday: { memories: 58, turns: 23 },
};

export const emptyMemoryList = {
  memories: [],
  total: 0,
  truncated: false,
  globals: 0,
  recalledToday: { memories: 0, turns: 0 },
};

const plainCount = 60;

export const plainMemoryList = {
  memories: Array.from({ length: plainCount }, (_, index) => ({
    id: `domain/note-${index + 1}`,
    scope: "agent",
    title: `Note de session ${index + 1}`,
    date: daysAgo(index + 1).slice(0, "2026-12-16".length),
  })),
  total: plainCount,
  truncated: false,
  recallsWarning: "Le journal des rappels est illisible : fin de fichier inattendue.",
};

export const settingsRecall = { items: 12, budgettokens: 4000, usedtokens: 1200 };

export const settingsMemoryNote = {
  key: commentsKey,
  kind: "feedback",
  title: "Jamais de commentaire dans le code",
  body: "Le code se documente par ses noms.\n\nSeule exception : une directive que le compilateur ou le linter exige.",
};

export const memoryHits = `${commentsKey}\t[feedback]\tJamais de commentaire dans le code\nprojects/herrscher/fusion\t[project]\tFusion sur accord et CI verte`;

const skillAgent = "Rin";

function learnedSkill(label: string, description: string, sessions: number, approved: boolean) {
  return {
    name: `agents/${skillAgent}/skills/${label}`,
    label,
    agents: [skillAgent],
    origin: "learned",
    description,
    state: "active",
    approved,
    lastSeen: daysAgo(1),
    sessions,
  };
}

export const releaseSkill = `agents/${skillAgent}/skills/release-herrscher`;

export const settingsLearnedSkills = [
  learnedSkill(
    "release-herrscher",
    "Tag, gh release puis go install à la racine du module",
    3,
    false,
  ),
  learnedSkill("worktree-pr", "Corriger dans un worktree, revue 8 axes, ouvrir la PR", 4, false),
  learnedSkill("relire-journal", "Lire le journal avant de relancer", 5, true),
  learnedSkill("bump-contracts", "Monter les contrats dans chaque module", 6, true),
  learnedSkill("trier-issues", "Ranger les issues par sujet", 3, true),
  learnedSkill("banc-pixels", "Comparer un écran à sa maquette", 8, true),
];

export const settingsSkillText = {
  body: "# release-herrscher\n\n1. Poser le tag sur master.\n2. Créer la release.\n3. Lancer go install à la racine du module.",
};

const skillKeyParam = verbParam("key", "clé de la skill apprise", true);

export const memoryVerbs = [
  verb(memoryPaths.show, "rendre le texte d'un souvenir", [
    verbParam("key", "clé du souvenir", true),
  ]),
  verb(memoryPaths.recall, "lire ou régler le rappel", [
    verbParam("items", "souvenirs injectés par tour", false, true),
    verbParam("budget-tokens", "budget de contexte en jetons", false, true),
  ]),
  verb(memoryPaths.skillText, "rendre le texte d'une skill apprise", [skillKeyParam]),
  verb(memoryPaths.skillApproval, "activer une skill apprise", [skillKeyParam]),
  verb(memoryPaths.skillRefusal, "refuser une skill apprise", [skillKeyParam]),
];
