import { callOf, type VerbCall } from "../verbs/call";
import { family, text as textParam } from "../verbs/declare";
import { oneOf } from "./health";
import { decodeJson, isRow, parseAll, type Row, text } from "./wire";

export const editorStates = ["installed", "connected", "missing", "manual"] as const;
export type EditorState = (typeof editorStates)[number];

export interface EditorExtension {
  name: string;
  version: string;
}

export interface Editor {
  id: string;
  name: string;
  state: EditorState;
  default: boolean;
  extension: EditorExtension | null;
  capabilities: string[];
  detectedIn: string | null;
  products: string[];
  protocol: string | null;
  snippet: string | null;
  install: VerbCall;
}

export interface EditorSettings {
  openWith: string;
  worktreeWindow: boolean;
  selection: string;
  inlineDiffs: boolean;
  approvals: boolean;
  mcpServer: boolean;
}

export type EditorChange =
  | { field: "openWith"; value: string }
  | { field: "worktreeWindow"; value: boolean }
  | { field: "inlineDiffs"; value: boolean }
  | { field: "approvals"; value: boolean }
  | { field: "mcpServer"; value: boolean };

const editorFamily = family("editor");

const editorInstallVerb = editorFamily.act("install", { params: { name: textParam(true) } });

function nonEmpty(value: string): string | null {
  return value === "" ? null : value;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function parseExtension(row: Row): EditorExtension | null {
  if (!isRow(row.extension)) {
    return null;
  }
  const name = text(row.extension, "name");
  return name === "" ? null : { name, version: text(row.extension, "version") };
}

function parseEditor(row: Row): Editor | null {
  const id = text(row, "id");
  const name = text(row, "name");
  const state = oneOf(text(row, "state"), editorStates);
  if (id === "" || name === "" || state === null) {
    return null;
  }
  return {
    id,
    name,
    state,
    default: row.default === true,
    extension: parseExtension(row),
    capabilities: stringList(row.capabilities),
    detectedIn: nonEmpty(text(row, "detectedin")),
    products: stringList(row.products),
    protocol: nonEmpty(text(row, "protocol")),
    snippet: nonEmpty(text(row, "snippet")),
    install: callOf(editorInstallVerb, { name: id }),
  };
}

export function parseEditors(json: string): Editor[] | null {
  const decoded = decodeJson(json);
  return Array.isArray(decoded) ? parseAll(decoded, parseEditor) : null;
}

export function parseEditorSettings(json: string): EditorSettings | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const openWith = text(decoded, "openwith");
  const selection = text(decoded, "selection");
  const flags = [decoded.worktreewindow, decoded.inlinediffs, decoded.approvals, decoded.mcpserver];
  if (openWith === "" || selection === "" || !flags.every((flag) => typeof flag === "boolean")) {
    return null;
  }
  return {
    openWith,
    worktreeWindow: decoded.worktreewindow === true,
    selection,
    inlineDiffs: decoded.inlinediffs === true,
    approvals: decoded.approvals === true,
    mcpServer: decoded.mcpserver === true,
  };
}

export const editorListVerb = editorFamily.read("list", parseEditors, { json: true });
export const editorDetectVerb = editorFamily.read("detect", parseEditors, { json: true });
export const editorSettingsVerb = editorFamily.read("settings", parseEditorSettings, {
  json: true,
});

const editorSetVerb = editorFamily.act("set", {
  params: {
    "open-with": textParam(),
    "worktree-window": textParam(),
    "inline-diffs": textParam(),
    approvals: textParam(),
    "mcp-server": textParam(),
  },
});

export function editorSetCall(change: EditorChange): VerbCall {
  if (change.field === "openWith") {
    return callOf(editorSetVerb, { "open-with": change.value });
  }
  if (change.field === "worktreeWindow") {
    return callOf(editorSetVerb, { "worktree-window": String(change.value) });
  }
  if (change.field === "inlineDiffs") {
    return callOf(editorSetVerb, { "inline-diffs": String(change.value) });
  }
  if (change.field === "approvals") {
    return callOf(editorSetVerb, { approvals: String(change.value) });
  }
  return callOf(editorSetVerb, { "mcp-server": String(change.value) });
}

export function shortcutKeys(selection: string): string[] {
  return selection
    .split("+")
    .map((key) => key.trim())
    .filter((key) => key !== "");
}

export type EditorLead =
  | { key: "editors.row.protocol"; protocol: string }
  | { key: "editors.row.missing"; products: string[] }
  | { key: "editors.row.snippet"; snippet: string }
  | { key: "editors.row.detected"; path: string }
  | { key: "editors.row.extension"; name: string; version: string; capabilities: string[] };

export function editorLead(editor: Editor): EditorLead | null {
  if (editor.state === "connected" && editor.protocol !== null) {
    return { key: "editors.row.protocol", protocol: editor.protocol };
  }
  if (editor.state === "missing" && editor.products.length > 0) {
    return { key: "editors.row.missing", products: editor.products };
  }
  if (editor.state === "manual" && editor.snippet !== null) {
    return { key: "editors.row.snippet", snippet: editor.snippet };
  }
  if (editor.detectedIn !== null) {
    return { key: "editors.row.detected", path: editor.detectedIn };
  }
  if (editor.extension !== null) {
    return {
      key: "editors.row.extension",
      name: editor.extension.name,
      version: editor.extension.version,
      capabilities: editor.capabilities,
    };
  }
  return null;
}
