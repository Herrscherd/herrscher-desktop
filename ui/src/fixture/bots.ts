import { colorPresets } from "../model/agentFields";
import { botPaths } from "../model/agentStudio";
import { verb, verbParam } from "./daemonVerbs";

const [rose, amber, teal] = colorPresets;

const botAgent = { ...verbParam("name", "agent du bot", true), Operand: true };
const botGateway = { ...verbParam("gateway", "passerelle du bot", true), Operand: true };

export const botSettingsVerbs = [
  verb(botPaths.listBots, "lister les bots de tous les agents"),
  verb(botPaths.writeBot, "changer les réglages d’un bot", [
    botAgent,
    botGateway,
    verbParam("active", "le bot répond, on ou off", false),
    verbParam("answers-to", "à quoi il répond", false),
    verbParam("can", "ce qu’il peut faire", false),
    verbParam("hourly", "réponses par heure et par personne", false),
    verbParam("daily", "dollars par jour", false),
  ]),
  verb(botPaths.setDuo, "choisir quand le relecteur intervient", [
    verbParam("when", "turn, pr ou request", true),
  ]),
];

export const botAgents = [
  {
    name: "Herrscher",
    tags: [],
    backend: "claude",
    model: "claude-sonnet-5-5",
    color: rose,
    default: true,
  },
  { name: "Neublox", tags: [], backend: "claude", model: "claude-haiku-5-5", color: teal },
  {
    name: "Relecteur",
    tags: [],
    backend: "grok",
    model: "grok-4",
    color: amber,
    defaultReviewer: true,
  },
];

export const settingsBots = {
  bots: [
    {
      agent: "Herrscher",
      gateway: "discord",
      handle: "herrscher",
      place: "Discord VSK Studio, #dev et #protocole",
      active: true,
      readOnly: false,
      validated: false,
      answers: 142,
      pending: 0,
      vendor: "claude",
      model: "claude-sonnet-5-5",
      account: "VSK Studio",
      persona: "Assistant de l’équipe herrscher, concis, en français",
      roles: ["@dev"],
      answersTo: ["mentions", "replies"],
      can: ["code", "memory"],
      hourly: 5,
      daily: 3,
    },
    {
      agent: "Neublox",
      gateway: "telegram",
      handle: "neublox_help",
      place: "Telegram, groupe public Neublox",
      active: true,
      readOnly: true,
      validated: false,
      answers: 61,
      pending: 0,
      vendor: "claude",
      model: "claude-haiku-5-5",
      account: "VSK Studio",
      persona: "Répond aux questions des joueurs, sans jargon",
      roles: [],
      answersTo: ["mentions"],
      can: [],
      hourly: 3,
      daily: 1,
    },
    {
      agent: "Relecteur",
      gateway: "x",
      handle: "herrscher_dev",
      place: "X, réponses aux mentions publiques",
      active: true,
      readOnly: false,
      validated: true,
      answers: 12,
      pending: 3,
      vendor: "grok",
      model: "grok-4",
      account: "",
      persona: "Parle du projet en public, court et factuel",
      roles: [],
      answersTo: ["mentions"],
      can: ["code"],
      hourly: null,
      daily: 2,
    },
  ],
  duo: { when: "pr" },
};
