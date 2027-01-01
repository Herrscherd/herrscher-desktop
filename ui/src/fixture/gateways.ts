import { gatewayPaths } from "../model/gatewayPaths";
import matrixMark from "./brands/matrix.svg?raw";
import slackMark from "./brands/slack-ink.svg?raw";
import { verb, verbParam } from "./daemonVerbs";

export const gatewayVerbs = [
  verb(gatewayPaths.list, "lister les passerelles et ce qu’elles reçoivent"),
  verb(gatewayPaths.defaults, "choisir les surfaces par défaut et où demander un accord", [
    verbParam("surfaces", "app, ou les noms des passerelles séparés par une virgule", false),
    verbParam("ask", "everywhere, active ou app", false),
  ]),
  verb(gatewayPaths.set, "activer ou couper une passerelle", [
    verbParam("name", "nom de la passerelle", true),
    verbParam("enabled", "on ou off", true),
  ]),
  verb(gatewayPaths.place, "choisir ce que le salon d’un projet reçoit", [
    verbParam("gateway", "nom de la passerelle", true),
    verbParam("project", "nom du projet", true),
    verbParam("messages", "on ou off", false),
    verbParam("approvals", "on ou off", false),
    verbParam("turns", "on ou off", false),
  ]),
  verb(gatewayPaths.allow, "autoriser un chat", [
    verbParam("gateway", "nom de la passerelle", true),
    verbParam("chat", "identifiant du chat", true),
  ]),
  verb(gatewayPaths.access, "ouvrir ou couper l’accès web et téléphone", [
    verbParam("enabled", "on ou off", true),
  ]),
];

export const settingsGatewayList = {
  defaults: { surfaces: ["discord"], ask: "everywhere" },
  gateways: [
    {
      name: "discord",
      displayName: "Discord",
      enabled: true,
      identity: "bot Herrscher#4410, serveur VSK Studio",
      places: [
        {
          project: "herrscher",
          place: "#protocole, un fil par session",
          messages: true,
          approvals: true,
          turns: true,
        },
        {
          project: "neublox",
          place: "#neublox-dev",
          messages: true,
          approvals: false,
          turns: true,
        },
        { project: "vogt", place: "#ci-vogt", messages: false, approvals: true, turns: true },
      ],
    },
    {
      name: "telegram",
      displayName: "Telegram",
      enabled: true,
      identity: "@herrscher_bot, long polling",
      chats: [
        { id: "5100000009", title: "Shan", shared: false },
        { id: "-1002200000000", title: "VSK ops", shared: true },
      ],
      receives: ["approvals", "turns", "ci"],
      token: { hint: "7012…", store: "keyring" },
    },
  ],
  access: { enabled: true, network: "Tailscale", address: "herrscher.tail2b.ts.net" },
  installable: [
    {
      name: "slack",
      displayName: "Slack",
      summary: "App d’espace de travail, un fil par session",
      module: "example.org/herrscher-slack-gateway",
      mark: slackMark,
    },
    {
      name: "matrix",
      displayName: "Matrix",
      summary: "Plugin communautaire, serveur auto-hébergé",
      module: "example.org/herrscher-matrix-gateway",
      mark: matrixMark,
    },
  ],
};
