import type { Failure } from "../daemon";
import { type Language, translator } from "../i18n";
import { callOf, read, sendCall } from "../verbs/call";
import { uiAppsDelete, uiAppsSet } from "../verbs/catalog";
import { family, text } from "../verbs/declare";
import type { UIBundle } from "./contributions";
import type { Reading } from "./listing";
import { isRevision } from "./profileSync";
import { decodeJson, isRow } from "./wire";

export const maxUserAppArgumentBytes = 128 * 1024;

const userAppIdPattern = /^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/;

export function isUserAppId(value: string): boolean {
  return userAppIdPattern.test(value);
}

export interface UserAppSummary {
  id: string;
  revision: string;
  served: boolean;
}

export function parseUserAppList(json: string): UserAppSummary[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const apps: UserAppSummary[] = [];
  for (const item of decoded) {
    if (!isRow(item) || typeof item.id !== "string" || !isUserAppId(item.id)) {
      return null;
    }
    if (typeof item.revision !== "string" || item.revision === "") {
      return null;
    }
    if (typeof item.served !== "boolean") {
      return null;
    }
    apps.push({ id: item.id, revision: item.revision, served: item.served });
  }
  return apps;
}

export function servedUserKinds(apps: UserAppSummary[]): string[] {
  return apps.filter((app) => app.served).map((app) => app.id);
}

export interface UserAppRead {
  revision: string;
  document: string;
}

export function parseUserAppRead(json: string): UserAppRead | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || typeof decoded.revision !== "string" || decoded.revision === "") {
    return null;
  }
  if (!isRow(decoded.app)) {
    return null;
  }
  return { revision: decoded.revision, document: JSON.stringify(decoded.app, null, 2) };
}

export function compactUserAppDocument(text: string): string | null {
  const decoded = decodeJson(text);
  if (!isRow(decoded)) {
    return null;
  }
  return JSON.stringify(decoded);
}

export function userAppArgumentBytes(document: string): number {
  return new TextEncoder().encode(document).length;
}

export function fitsUserAppArgument(document: string): boolean {
  return userAppArgumentBytes(document) <= maxUserAppArgumentBytes;
}

export function starterUserAppDocument(id: string): string {
  const en = translator("en");
  const fr = translator("fr");
  const titleId = `${id}.title`;
  const textId = `${id}.text`;
  const document = {
    declaration: {
      widgets: [{ id: `${id}.home`, title: titleId, root: { type: "markdown", text: textId } }],
    },
    catalog: {
      en: [
        { id: titleId, other: en("userApps.starter.title") },
        { id: textId, other: en("userApps.starter.text") },
      ],
      fr: [
        { id: titleId, other: fr("userApps.starter.title") },
        { id: textId, other: fr("userApps.starter.text") },
      ],
    },
  };
  return JSON.stringify(document, null, 2);
}

export function markUserBundles(bundles: UIBundle[], userKinds: string[]): UIBundle[] {
  return bundles.map((bundle) =>
    userKinds.includes(bundle.kind) ? { ...bundle, origin: "user" as const } : bundle,
  );
}

const uiApps = family("ui apps");
const uiAppsListVerb = uiApps.read("list", parseUserAppList, { json: true });
const uiAppsGetVerb = uiApps.read("get", parseUserAppRead, {
  json: true,
  params: { id: text(true) },
});

export function listUserApps(language: Language): Promise<Reading<UserAppSummary[]>> {
  return read(uiAppsListVerb, {}, language);
}

export function readUserApp(language: Language, id: string): Promise<Reading<UserAppRead>> {
  return read(uiAppsGetVerb, { id }, language);
}

export type UserAppWrite =
  | { kind: "saved"; revision: string }
  | { kind: "deleted" }
  | { kind: "exists"; id: string }
  | { kind: "refused"; reason: string }
  | { kind: "failed"; failure: Failure }
  | { kind: "tooLarge" }
  | { kind: "notJson" };

export async function saveUserApp(
  language: Language,
  id: string,
  document: string,
  knownRevision: string | null,
  listedIds: readonly string[],
): Promise<UserAppWrite> {
  const compact = compactUserAppDocument(document);
  if (compact === null) {
    return { kind: "notJson" };
  }
  if (!fitsUserAppArgument(compact)) {
    return { kind: "tooLarge" };
  }
  if (knownRevision === null && listedIds.includes(id)) {
    return { kind: "exists", id };
  }
  const outcome = await sendCall(
    callOf(uiAppsSet, { id, app: compact, "if-revision": knownRevision ?? undefined }),
    language,
  );
  if (!outcome.ok) {
    return { kind: "failed", failure: outcome.failure };
  }
  if (outcome.reply.kind === "refused") {
    return { kind: "refused", reason: outcome.reply.reason };
  }
  const saved = outcome.reply.text.trim();
  if (!isRevision(saved)) {
    return { kind: "failed", failure: { code: "reply_unreadable", detail: "ui apps set" } };
  }
  return { kind: "saved", revision: saved };
}

export async function deleteUserApp(
  language: Language,
  id: string,
  knownRevision: string,
): Promise<UserAppWrite> {
  const outcome = await sendCall(
    callOf(uiAppsDelete, { id, "if-revision": knownRevision }),
    language,
  );
  if (!outcome.ok) {
    return { kind: "failed", failure: outcome.failure };
  }
  if (outcome.reply.kind === "refused") {
    return { kind: "refused", reason: outcome.reply.reason };
  }
  return { kind: "deleted" };
}
