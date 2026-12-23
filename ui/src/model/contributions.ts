import { tolerates } from "../protocol/guard";
import type * as Wire from "../protocol/types";
import { validateUIBundle } from "../protocol/validators";
import {
  type ActionNode,
  actionOf,
  type BlockNode,
  type BlockTone,
  bindingOf,
  blockOf,
  oneOfTone,
} from "./blockTree";
import { decodeJson } from "./wire";

export const maxSurfaceItems = 64;

export const uiObjects = ["session", "instance", "account", "approval"] as const;

export type UIObject = (typeof uiObjects)[number];

export interface UIPanel {
  id: string;
  title: string;
  icon: string;
  object: UIObject;
  root: BlockNode;
}

export interface UIMenuItem {
  object: UIObject;
  action: ActionNode;
}

export interface UIRailEntry {
  id: string;
  label: string;
  description?: string;
  icon: string;
  order: number;
  opens: string;
  badge?: BlockNode | null;
}

export interface UIView {
  id: string;
  title: string;
  params: string[];
  root: BlockNode | null;
}

export interface UISettingsPage {
  id: string;
  title: string;
  icon: string;
  order: number;
  settings: string[];
  root: BlockNode | null;
}

export interface UIStatusItem {
  id: string;
  label: string;
  icon: string;
  opens: string;
  root: BlockNode;
}

export interface UINoticeCategory {
  id: string;
  label: string;
  icon: string;
  tone: BlockTone;
}

export interface UIWidget {
  id: string;
  title: string;
  icon: string;
  root: BlockNode;
}

export interface UIDeclaration {
  brand?: string;
  rail: UIRailEntry[];
  views: UIView[];
  settings: UISettingsPage[];
  panels: UIPanel[];
  menus: UIMenuItem[];
  palette: ActionNode[];
  status: UIStatusItem[];
  notices: UINoticeCategory[];
  widgets: UIWidget[];
}

export interface UIBundle {
  kind: string;
  origin?: "user";
  declaration: UIDeclaration;
  icons: Record<string, string>;
}

export function parseContributions(json: string): UIBundle[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  return decoded.flatMap((item) =>
    tolerates(validateUIBundle, item) ? (bundleOf(item) ?? []) : [],
  );
}

function bundleOf(bundle: Partial<Wire.UIBundle>): UIBundle | null {
  const kind = bundle.kind ?? "";
  if (kind === "") {
    return null;
  }
  const declaration = bundle.declaration ?? {};
  const views = (declaration.views ?? []).flatMap(viewOf);
  return {
    kind,
    declaration: declarationOf(declaration, views),
    icons: iconsOf(bundle.icons ?? {}),
  };
}

function declarationOf(declaration: Partial<Wire.UIDeclaration>, views: UIView[]): UIDeclaration {
  return {
    brand: declaration.brand ?? "",
    rail: (declaration.rail ?? []).flatMap((entry) => railOf(entry, views)),
    views,
    settings: (declaration.settings ?? []).flatMap(settingsOf),
    panels: (declaration.panels ?? []).flatMap(panelOf).slice(0, maxSurfaceItems),
    menus: (declaration.menus ?? []).flatMap(menuOf).slice(0, maxSurfaceItems),
    palette: (declaration.palette ?? [])
      .flatMap((item) => actionOf(item) ?? [])
      .slice(0, maxSurfaceItems),
    status: (declaration.status ?? [])
      .flatMap((item) => statusOf(item, views))
      .slice(0, maxSurfaceItems),
    notices: (declaration.notices ?? []).flatMap(noticeOf).slice(0, maxSurfaceItems),
    widgets: (declaration.widgets ?? []).flatMap(widgetOf).slice(0, maxSurfaceItems),
  };
}

function viewOf(view: Partial<Wire.UIView>): UIView[] {
  const id = view.id ?? "";
  const title = view.title ?? "";
  if (id === "" || title === "") {
    return [];
  }
  return [{ id, title, params: view.params ?? [], root: blockOrNull(view.root) }];
}

function railOf(entry: Partial<Wire.UIRailEntry>, views: UIView[]): UIRailEntry[] {
  const id = entry.id ?? "";
  const label = entry.label ?? "";
  const opens = entry.opens ?? "";
  if (id === "" || label === "" || opens === "" || !views.some((view) => view.id === opens)) {
    return [];
  }
  return [
    {
      id,
      label,
      description: entry.description ?? "",
      icon: entry.icon ?? "",
      order: entry.order ?? 0,
      opens,
      badge: statOf(label, entry.badge),
    },
  ];
}

function statOf(title: string, bind: Partial<Wire.UIBinding> | undefined): BlockNode | null {
  const root = blockOf({ type: "stat", title });
  const binding = bind === undefined ? null : bindingOf(bind);
  return root === null || binding === null ? null : { ...root, bind: binding };
}

function settingsOf(page: Partial<Wire.UISettingsPage>): UISettingsPage[] {
  const id = page.id ?? "";
  const title = page.title ?? "";
  if (id === "" || title === "") {
    return [];
  }
  return [
    {
      id,
      title,
      icon: page.icon ?? "",
      order: page.order ?? 0,
      settings: page.settings ?? [],
      root: blockOrNull(page.root),
    },
  ];
}

function panelOf(panel: Partial<Wire.UIPanel>): UIPanel[] {
  const id = panel.id ?? "";
  const title = panel.title ?? "";
  const object = objectOf(panel.object ?? "");
  const root = blockOrNull(panel.root);
  if (id === "" || title === "" || object === null || root === null) {
    return [];
  }
  return [{ id, title, icon: panel.icon ?? "", object, root }];
}

function menuOf(item: Partial<Wire.UIMenuItem>): UIMenuItem[] {
  const object = objectOf(item.object ?? "");
  const action = item.action === undefined ? null : actionOf(item.action);
  if (object === null || action === null) {
    return [];
  }
  return [{ object, action }];
}

function objectOf(value: string): UIObject | null {
  return (uiObjects as readonly string[]).includes(value) ? (value as UIObject) : null;
}

function statusOf(item: Partial<Wire.UIStatusItem>, views: UIView[]): UIStatusItem[] {
  const id = item.id ?? "";
  const label = item.label ?? "";
  const root = statOf(label, item.bind);
  if (id === "" || label === "" || root === null) {
    return [];
  }
  const opens = item.opens ?? "";
  return [
    {
      id,
      label,
      icon: item.icon ?? "",
      opens: views.some((view) => view.id === opens) ? opens : "",
      root,
    },
  ];
}

function noticeOf(item: Partial<Wire.UINoticeCategory>): UINoticeCategory[] {
  const id = item.id ?? "";
  const label = item.label ?? "";
  if (id === "" || label === "") {
    return [];
  }
  return [{ id, label, icon: item.icon ?? "", tone: oneOfTone(item.tone ?? "") }];
}

function widgetOf(item: Partial<Wire.UIWidget>): UIWidget[] {
  const id = item.id ?? "";
  const title = item.title ?? "";
  const root = blockOrNull(item.root);
  if (id === "" || title === "" || root === null) {
    return [];
  }
  return [{ id, title, icon: item.icon ?? "", root }];
}

function blockOrNull(block: Partial<Wire.UIBlock> | undefined): BlockNode | null {
  return block === undefined ? null : blockOf(block);
}

function iconsOf(icons: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(icons).filter(([name]) => name.endsWith(".svg")));
}
