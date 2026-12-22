import { isRow, type Row, text } from "./wire";

export const maxBlockDepth = 8;
export const maxBlockCount = 1024;

export const knownBlockTypes = [
  "stack",
  "columns",
  "tabs",
  "split",
  "list",
  "table",
  "fields",
  "card",
  "stat",
  "timeline",
  "markdown",
  "diff",
  "form",
  "empty",
  "notice",
  "button",
  "link",
  "code",
] as const;

export type KnownBlockType = (typeof knownBlockTypes)[number];

export function isKnownBlockType(type: string): type is KnownBlockType {
  return (knownBlockTypes as readonly string[]).includes(type);
}

export const blockTones = ["", "info", "success", "warning", "danger"] as const;

export type BlockTone = (typeof blockTones)[number];

export const blockFormats = [
  "",
  "number",
  "bytes",
  "duration",
  "time",
  "relative",
  "badge",
  "code",
] as const;

export type BlockFormat = (typeof blockFormats)[number];

export interface BindingNode {
  verb: string[];
  params: Record<string, string>;
  select: string;
  everySeconds: number;
  onEvents: string[];
}

export interface FieldNode {
  label: string;
  path: string;
  format: BlockFormat;
}

export interface ActionNode {
  id: string;
  label: string;
  icon: string;
  run: string[];
  opens: string;
  params: Record<string, string>;
  confirm: string;
  tone: BlockTone;
}

export interface BlockNode {
  type: string;
  title: string;
  text: string;
  empty: string;
  tone: BlockTone;
  href: string;
  bind: BindingNode | null;
  writes: string[];
  fields: FieldNode[];
  actions: ActionNode[];
  children: BlockNode[];
}

export function parseBlock(value: unknown): BlockNode | null {
  if (!isRow(value)) {
    return null;
  }
  const type = text(value, "type");
  if (type === "") {
    return null;
  }
  return {
    type,
    title: text(value, "title"),
    text: text(value, "text"),
    empty: text(value, "empty"),
    tone: oneOfTone(text(value, "tone")),
    href: text(value, "href"),
    bind: parseBinding(value.bind),
    writes: stringsOf(value, "writes"),
    fields: listOf(value, "fields").flatMap((item) => parseField(item) ?? []),
    actions: listOf(value, "actions").flatMap((item) => parseAction(item) ?? []),
    children: listOf(value, "children").flatMap((item) => parseBlock(item) ?? []),
  };
}

function parseBinding(value: unknown): BindingNode | null {
  if (!isRow(value)) {
    return null;
  }
  const verb = stringsOf(value, "verb");
  if (verb.length === 0) {
    return null;
  }
  const refresh = isRow(value.refresh) ? value.refresh : {};
  return {
    verb,
    params: stringMapOf(value.params),
    select: text(value, "select"),
    everySeconds: typeof refresh.everySeconds === "number" ? refresh.everySeconds : 0,
    onEvents: stringsOf(refresh, "onEvents"),
  };
}

function parseField(value: unknown): FieldNode | null {
  if (!isRow(value)) {
    return null;
  }
  return {
    label: text(value, "label"),
    path: text(value, "path"),
    format: oneOfFormat(text(value, "format")),
  };
}

export function parseAction(value: unknown): ActionNode | null {
  if (!isRow(value)) {
    return null;
  }
  const label = text(value, "label");
  if (label === "") {
    return null;
  }
  return {
    id: text(value, "id"),
    label,
    icon: text(value, "icon"),
    run: stringsOf(value, "run"),
    opens: text(value, "opens"),
    params: stringMapOf(value.params),
    confirm: text(value, "confirm"),
    tone: oneOfTone(text(value, "tone")),
  };
}

export function oneOfTone(value: string): BlockTone {
  return (blockTones as readonly string[]).includes(value) ? (value as BlockTone) : "";
}

function oneOfFormat(value: string): BlockFormat {
  return (blockFormats as readonly string[]).includes(value) ? (value as BlockFormat) : "";
}

function listOf(row: Row, key: string): unknown[] {
  const value = row[key];
  return Array.isArray(value) ? value : [];
}

function stringsOf(row: Row, key: string): string[] {
  return listOf(row, key).filter((item): item is string => typeof item === "string");
}

function stringMapOf(value: unknown): Record<string, string> {
  if (!isRow(value)) {
    return {};
  }
  const map: Record<string, string> = {};
  for (const [name, item] of Object.entries(value)) {
    if (typeof item === "string") {
      map[name] = item;
    }
  }
  return map;
}

export function blockDepth(node: BlockNode): number {
  return 1 + Math.max(0, ...node.children.map(blockDepth));
}

export function blockCount(node: BlockNode): number {
  return 1 + node.children.reduce((total, child) => total + blockCount(child), 0);
}

export function fitsBlockLimits(node: BlockNode): boolean {
  return blockDepth(node) <= maxBlockDepth && blockCount(node) <= maxBlockCount;
}
