import type { MessageKey, Translate } from "../i18n";
import { gatewayLabel } from "./agentProfile";
import { editorName } from "./editor";
import { fileCountKey, type ReviewChanges } from "./review";
import { hostOfUrl, type LinkedItem, noSurfaces, type SessionSurfaces } from "./sessionSurfaces";
import type { Session } from "./sessions";

export const surfaceIds = [
  "browser",
  "terminal",
  "files",
  "diff",
  "pullRequest",
  "links",
  "device",
  "aside",
  "editor",
] as const;
export type SurfaceId = (typeof surfaceIds)[number];

export const surfaceLetters = {
  browser: "B",
  terminal: "T",
  files: "F",
  diff: "D",
  pullRequest: "P",
  links: "L",
  device: "M",
  aside: "S",
  editor: "E",
} as const satisfies Record<SurfaceId, string>;

export interface SurfaceRow {
  id: SurfaceId;
  detail: string;
  available: boolean;
  driven: boolean;
}

export interface SurfaceFacts {
  session: Pick<Session, "branch" | "pullRequest" | "surfaces" | "issue" | "worktree">;
  changes: ReviewChanges | null;
  editableFolder: string | null;
  editor: string | null;
}

type Detail = string | null;

export function linkedItemsOf(session: SurfaceFacts["session"]): LinkedItem[] {
  const links = session.surfaces?.links ?? [];
  if (links.length > 0 || session.issue === null) {
    return links;
  }
  return [{ kind: "issue", label: `#${session.issue.number}`, url: null, gateway: "" }];
}

function linksDetail(links: readonly LinkedItem[], t: Translate): Detail {
  if (links.length === 0) {
    return null;
  }
  const threads = new Map<string, number>();
  for (const link of links) {
    if (link.kind === "thread") {
      threads.set(link.gateway, (threads.get(link.gateway) ?? 0) + 1);
    }
  }
  return [
    ...links.filter((link) => link.kind !== "thread").map((link) => link.label),
    ...[...threads].map(([gateway, count]) =>
      t(count === 1 ? "surfaceMenu.threadOne" : "surfaceMenu.threadCount", {
        count,
        gateway: gatewayLabel(gateway),
      }).trim(),
    ),
  ].join(", ");
}

function diffDetail(changes: ReviewChanges | null, t: Translate): string {
  if (changes === null) {
    return "";
  }
  const { files, added, removed } = changes.totals;
  return t("surfaceMenu.diffDetail", { files: t(fileCountKey(files), { files }), added, removed });
}

function deviceDetail({ device }: SessionSurfaces, t: Translate): Detail {
  if (device === null) {
    return null;
  }
  return device.kind === null
    ? device.name
    : `${device.name}, ${t(`surfaceMenu.device.${device.kind}`)}`;
}

function pullRequestDetail({ pullRequest }: SurfaceFacts["session"], t: Translate): Detail {
  if (pullRequest === null) {
    return null;
  }
  return pullRequest.draft
    ? `#${pullRequest.number} ${t("panel.draftWord")}`
    : `#${pullRequest.number}`;
}

interface Offer {
  detail: string;
  available: boolean;
}

function offersOf(facts: SurfaceFacts, t: Translate): Record<SurfaceId, Offer> {
  const { session, changes, editableFolder, editor } = facts;
  const surfaces = session.surfaces ?? noSurfaces;
  const served = (detail: string): Offer => ({ detail, available: true });
  const orMissing = (detail: Detail, reason: MessageKey): Offer =>
    detail === null ? { detail: t(reason), available: false } : served(detail);
  return {
    browser: orMissing(
      surfaces.browser === null ? null : hostOfUrl(surfaces.browser.url),
      "surfaceMenu.missing.browser",
    ),
    terminal: orMissing(
      surfaces.terminals === null ? null : t("surfaceMenu.inWorktree"),
      "surfaceMenu.missing.terminal",
    ),
    files: orMissing(session.worktree === "" ? null : session.branch, "surfaceMenu.missing.files"),
    diff: served(diffDetail(changes, t)),
    pullRequest: orMissing(pullRequestDetail(session, t), "surfaceMenu.missing.pullRequest"),
    links: orMissing(linksDetail(linkedItemsOf(session), t), "surfaceMenu.missing.links"),
    device: orMissing(deviceDetail(surfaces, t), "surfaceMenu.missing.device"),
    aside: served(t("surfaceMenu.asideDetail")),
    editor: orMissing(
      editableFolder === null ? null : editorName(editor),
      "surfaceMenu.missing.editor",
    ),
  };
}

export function surfaceRows(facts: SurfaceFacts, t: Translate): SurfaceRow[] {
  const offers = offersOf(facts, t);
  return surfaceIds.map((id) => ({
    id,
    ...offers[id],
    driven: id === "browser" && facts.session.surfaces?.browser?.driven === true,
  }));
}

export interface SurfacePress {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

export type SurfaceKey =
  | { kind: "active"; whole: true }
  | { kind: "surface"; id: SurfaceId; whole: boolean };

export function surfaceKeyOf(press: SurfacePress): SurfaceKey | null {
  if (press.ctrlKey || press.metaKey || press.altKey) {
    return null;
  }
  if (press.key === "Enter") {
    return press.shiftKey ? { kind: "active", whole: true } : null;
  }
  const id = surfaceIds.find((surface) => surfaceLetters[surface] === press.key.toUpperCase());
  return id === undefined ? null : { kind: "surface", id, whole: press.shiftKey };
}
