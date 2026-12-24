import type * as Wire from "../protocol/types";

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

export function blockOf(block: Partial<Wire.UIBlock>): BlockNode | null {
  const type = block.type ?? "";
  if (type === "") {
    return null;
  }
  return {
    type,
    title: block.title ?? "",
    text: block.text ?? "",
    empty: block.empty ?? "",
    tone: oneOfTone(block.tone ?? ""),
    href: block.href ?? "",
    bind: block.bind === undefined ? null : bindingOf(block.bind),
    writes: block.writes ?? [],
    fields: (block.fields ?? []).map(fieldOf),
    actions: (block.actions ?? []).flatMap((item) => actionOf(item) ?? []),
    children: (block.children ?? []).flatMap((child) => blockOf(child) ?? []),
  };
}

export function bindingOf(bind: Partial<Wire.UIBinding>): BindingNode | null {
  const verb = bind.verb ?? [];
  if (verb.length === 0) {
    return null;
  }
  return {
    verb,
    params: bind.params ?? {},
    select: bind.select ?? "",
    everySeconds: bind.refresh?.everySeconds ?? 0,
    onEvents: bind.refresh?.onEvents ?? [],
  };
}

function fieldOf(field: Partial<Wire.UIField>): FieldNode {
  return {
    label: field.label ?? "",
    path: field.path ?? "",
    format: oneOfFormat(field.format ?? ""),
  };
}

export function actionOf(action: Partial<Wire.UIAction>): ActionNode | null {
  const label = action.label ?? "";
  if (label === "") {
    return null;
  }
  return {
    id: action.id ?? "",
    label,
    icon: action.icon ?? "",
    run: action.run ?? [],
    opens: action.opens ?? "",
    params: action.params ?? {},
    confirm: action.confirm ?? "",
    tone: oneOfTone(action.tone ?? ""),
  };
}

export function oneOfTone(value: string): BlockTone {
  return (blockTones as readonly string[]).includes(value) ? (value as BlockTone) : "";
}

function oneOfFormat(value: string): BlockFormat {
  return (blockFormats as readonly string[]).includes(value) ? (value as BlockFormat) : "";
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
