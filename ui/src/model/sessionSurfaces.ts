import { oneOf } from "./health";
import { isRow, type Row, text, textList } from "./wire";

export const browserActions = ["back", "forward", "reload", "inspect", "release"] as const;
export type BrowserAction = (typeof browserActions)[number];

export const agentGestures = ["click", "fill", "open"] as const;
export type AgentGesture = (typeof agentGestures)[number];

export interface DrivenGesture {
  gesture: AgentGesture;
  target: string;
}

export interface BrowserSurface {
  url: string;
  driven: boolean;
  gesture: DrivenGesture | null;
  frame: string | null;
  actions: BrowserAction[];
}

export interface TerminalSurface {
  id: string;
  title: string;
  driven: boolean;
  running: boolean;
  cursor: boolean;
  output: string;
}

export interface TerminalsSurface {
  canOpen: boolean;
  items: TerminalSurface[];
}

export const linkKinds = ["issue", "pullRequest", "thread"] as const;
export type LinkKind = (typeof linkKinds)[number];

export interface LinkedItem {
  kind: LinkKind;
  label: string;
  url: string | null;
  gateway: string;
}

export const deviceKinds = ["emulator", "physical"] as const;
export type DeviceKind = (typeof deviceKinds)[number];

export interface DeviceSurface {
  name: string;
  kind: DeviceKind | null;
  frame: string | null;
}

export interface SessionSurfaces {
  browser: BrowserSurface | null;
  terminals: TerminalsSurface | null;
  files: string[] | null;
  links: LinkedItem[];
  device: DeviceSurface | null;
}

export const noSurfaces: SessionSurfaces = {
  browser: null,
  terminals: null,
  files: null,
  links: [],
  device: null,
};

const drivenByAgent = "agent";

function webUrl(value: string): string | null {
  const url = URL.parse(value);
  return url !== null && (url.protocol === "https:" || url.protocol === "http:") ? value : null;
}

function imageFrame(row: Row): string | null {
  const frame = text(row, "frame");
  return frame.startsWith("data:image/") ? frame : null;
}

function rowsOf(value: unknown): Row[] {
  return Array.isArray(value) ? value.filter(isRow) : [];
}

function gestureOf(value: unknown): DrivenGesture | null {
  if (!isRow(value)) {
    return null;
  }
  const gesture = oneOf(text(value, "gesture"), agentGestures);
  return gesture === null ? null : { gesture, target: text(value, "target") };
}

function browserOf(value: unknown): BrowserSurface | null {
  if (!isRow(value)) {
    return null;
  }
  const url = webUrl(text(value, "url"));
  if (url === null) {
    return null;
  }
  const announced = textList(value, "actions");
  return {
    url,
    driven: text(value, "driver") === drivenByAgent,
    gesture: gestureOf(value.gesture),
    frame: imageFrame(value),
    actions: browserActions.filter((action) => announced.includes(action)),
  };
}

function terminalOf(row: Row): TerminalSurface[] {
  const id = text(row, "id");
  if (id === "") {
    return [];
  }
  return [
    {
      id,
      title: text(row, "title") || id,
      driven: text(row, "driver") === drivenByAgent,
      running: row.running === true,
      cursor: row.cursor === true,
      output: text(row, "output"),
    },
  ];
}

function terminalsOf(value: unknown): TerminalsSurface | null {
  return isRow(value)
    ? { canOpen: value.canOpen === true, items: rowsOf(value.items).flatMap(terminalOf) }
    : null;
}

function linkOf(row: Row): LinkedItem[] {
  const kind = oneOf(text(row, "kind"), linkKinds);
  const label = text(row, "label");
  return kind === null || label === ""
    ? []
    : [{ kind, label, url: webUrl(text(row, "url")), gateway: text(row, "gateway") }];
}

function deviceOf(value: unknown): DeviceSurface | null {
  if (!isRow(value) || text(value, "name") === "") {
    return null;
  }
  return {
    name: text(value, "name"),
    kind: oneOf(text(value, "kind"), deviceKinds),
    frame: imageFrame(value),
  };
}

export function sessionSurfacesOf(row: Row): SessionSurfaces | null {
  const { surfaces } = row;
  if (!isRow(surfaces)) {
    return null;
  }
  return {
    browser: browserOf(surfaces.browser),
    terminals: terminalsOf(surfaces.terminals),
    files: Array.isArray(surfaces.files) ? textList(surfaces, "files") : null,
    links: rowsOf(surfaces.links).flatMap(linkOf),
    device: deviceOf(surfaces.device),
  };
}

export function hostOfUrl(url: string): string {
  return new URL(url).host;
}

export function shownAddress(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/^([^/]+)\/$/, "$1");
}

export function isSecureAddress(url: string): boolean {
  const { protocol, hostname } = new URL(url);
  return protocol === "https:" || hostname === "localhost" || hostname === "127.0.0.1";
}
