import { noticePaths, noticeRoutesCall } from "../model/noticePaths";
import { argvOfCall } from "../verbs/call";
import { verb, verbParam } from "./daemonVerbs";

export const quietRead = "approve quiet --json";

export const pastNoticesRead = "notice list --json";

export const quietOff = {
  quiet_from: "",
  quiet_to: "",
  quiet_active: false,
  approval_remind: "2m0s",
  approval_remind_min: "10s",
  approval_remind_max: "1h0m0s",
};

export const noticeVerbs = [
  verb(noticePaths.read, "lister où part chaque notification"),
  verb(noticePaths.write, "choisir où part une notification", [
    verbParam("event", "événement", true),
    verbParam("surface", "phone ou le nom d’une passerelle", true),
    verbParam("value", "on ou off", true),
  ]),
];

const noticeRoutes = {
  routes: {
    approval: ["phone", "discord", "telegram"],
    turn: ["discord"],
    failure: ["phone", "discord"],
    pullRequest: [],
    host: ["phone"],
    quota: [],
    skill: [],
  },
};

export const noticeReplies: Record<string, string> = {
  [quietRead]: JSON.stringify({ ...quietOff, quiet_from: "22:00", quiet_to: "08:00" }),
  [argvOfCall(noticeRoutesCall).join(" ")]: JSON.stringify(noticeRoutes),
};
