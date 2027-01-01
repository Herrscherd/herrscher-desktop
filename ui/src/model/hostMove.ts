import type { Language, Translate } from "../i18n";
import { callOf, read, type VerbCall } from "../verbs/call";
import { sessionMove } from "../verbs/catalog";
import { family, flag, text as textParam } from "../verbs/declare";
import { weightText } from "./galleryText";
import {
  cpuPercent,
  type HostRow,
  hostPriceText,
  hostTable,
  isHostAsleep,
  localHostName,
  measuredLoadRatio,
} from "./hosts";
import type { Reading } from "./listing";
import type { Session } from "./sessions";
import { decodeJson, isRow, optionalCount, type Row, text } from "./wire";

export interface Uncommitted {
  files: number;
  bytes: number;
}

export interface MoveAgent {
  name: string;
  account: string;
}

export interface AwaitedTurn {
  session: string;
  seconds: number | null;
}

export interface MoveForecast {
  possible: boolean;
  afterTurn: boolean;
  message: string;
  uncommitted: Uncommitted | null;
  pendingApproval: boolean;
  agent: MoveAgent | null;
  awaited: AwaitedTurn | null;
  resumesConversation: boolean;
}

export type MoveFactKind = "refused" | "ready" | "waits" | "continues";

export interface MoveFact {
  kind: MoveFactKind;
  text: string;
  detail: string;
}

function uncommittedOf(row: Row): Uncommitted | null {
  const uncommitted = row.uncommitted;
  if (!isRow(uncommitted)) {
    return null;
  }
  const files = optionalCount(uncommitted, "files");
  const bytes = optionalCount(uncommitted, "bytes");
  return files === null || files === 0 || bytes === null ? null : { files, bytes };
}

function agentOf(row: Row): MoveAgent | null {
  const agent = row.agent;
  if (!isRow(agent) || agent.installed !== true || agent.accountAvailable !== true) {
    return null;
  }
  const name = text(agent, "name");
  const account = text(agent, "account");
  return name === "" || account === "" ? null : { name, account };
}

function awaitedOf(row: Row): AwaitedTurn | null {
  const awaited = row.awaited;
  if (!isRow(awaited)) {
    return null;
  }
  const session = text(awaited, "session");
  return session === "" ? null : { session, seconds: optionalCount(awaited, "seconds") };
}

export function parseMoveForecast(json: string): MoveForecast | null {
  const row = decodeJson(json);
  if (!isRow(row) || typeof row.possible !== "boolean") {
    return null;
  }
  return {
    possible: row.possible,
    afterTurn: row.afterTurn === true,
    message: text(row, "message"),
    uncommitted: uncommittedOf(row),
    pendingApproval: row.pendingApproval === true,
    agent: agentOf(row),
    awaited: awaitedOf(row),
    resumesConversation: row.resumesConversation === true,
  };
}

const moveForecast = family("session").read("move", parseMoveForecast, {
  json: true,
  params: { name: textParam(true), host: textParam(true), wait: flag(), check: flag() },
});

function hostArgument(host: string): string {
  return host === "" ? localHostName : host;
}

export function loadMoveForecast(
  name: string,
  host: string,
  language: Language,
): Promise<Reading<MoveForecast>> {
  return read(moveForecast, { name, host: hostArgument(host), wait: true, check: true }, language);
}

export function sessionMoveCall(name: string, host: string, wait = false): VerbCall {
  return callOf(sessionMove, { name, host: hostArgument(host), ...(wait ? { wait } : {}) });
}

export function hostValueOf(host: HostRow): string {
  return host.local ? "" : host.name;
}

export function sessionsMovableTo(sessions: readonly Session[], destination: string): Session[] {
  return sessions.filter(
    (session) => session.status !== "archived" && session.host !== destination,
  );
}

export function firstDestination(hosts: readonly HostRow[], current: string): string {
  const others = hostTable(hosts).filter((host) => hostValueOf(host) !== current);
  const chosen = others.find((host) => !isHostAsleep(host)) ?? others.at(0);
  return chosen === undefined ? current : hostValueOf(chosen);
}

export function hostLine(
  host: HostRow,
  sessions: number,
  language: Language,
  t: Translate,
): string {
  if (isHostAsleep(host)) {
    const price = hostPriceText(host, language);
    return [
      t("fleet.hosts.offline"),
      host.startSeconds === null ? null : t("move.startsIn", { seconds: host.startSeconds }),
      price === null ? null : t("move.hourly", { price }),
    ]
      .filter((part) => part !== null)
      .join(", ");
  }
  const cpu = measuredLoadRatio(host) === null ? null : cpuPercent(host);
  const count =
    host.maxSessions > 0
      ? t("move.sessionsOf", { count: sessions, limit: host.maxSessions })
      : t(sessions === 1 ? "fleet.hosts.sessions.one" : "fleet.hosts.sessions.many", {
          count: sessions,
        });
  return [cpu === null ? null : t("move.cpu", { percent: cpu }), count]
    .filter((part) => part !== null)
    .join(", ");
}

export function allowsProject(host: HostRow, project: string): boolean {
  return !host.local && project !== "" && (host.allProjects || host.projects.includes(project));
}

function turnLength(seconds: number | null, t: Translate): string {
  if (seconds === null) {
    return "";
  }
  return seconds < 60
    ? t("move.aboutSeconds", { count: seconds })
    : t("move.aboutMinutes", { count: Math.round(seconds / 60) });
}

export function moveFacts(
  forecast: MoveForecast,
  destination: { host: HostRow; project: string },
  vendorName: (vendor: string) => string,
  language: Language,
  t: Translate,
): MoveFact[] {
  const { agent, uncommitted, awaited } = forecast;
  const facts: MoveFact[] = [];
  if (!forecast.possible) {
    facts.push({ kind: "refused", text: forecast.message, detail: "" });
  }
  if (agent !== null) {
    facts.push({
      kind: "ready",
      text: t("move.agentReady", { agent: vendorName(agent.name), account: agent.account }),
      detail: "",
    });
  }
  if (allowsProject(destination.host, destination.project)) {
    facts.push({
      kind: "ready",
      text: t("move.projectAllowed", { project: destination.project, host: destination.host.name }),
      detail: "",
    });
  }
  if (uncommitted !== null) {
    facts.push({
      kind: "ready",
      text: t(uncommitted.files === 1 ? "move.files.one" : "move.files.many", {
        count: uncommitted.files,
      }),
      detail: weightText(uncommitted.bytes, language, t),
    });
  }
  if (forecast.afterTurn) {
    facts.push({
      kind: "waits",
      text:
        awaited === null
          ? t("move.turnFirst")
          : t("move.namedTurnFirst", { session: awaited.session }),
      detail: turnLength(awaited?.seconds ?? null, t),
    });
  }
  if (forecast.resumesConversation) {
    facts.push({ kind: "continues", text: t("move.conversation"), detail: "" });
  }
  return facts;
}
