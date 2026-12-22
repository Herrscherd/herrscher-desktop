import {
  type ActionNode,
  type BlockNode,
  type BlockTone,
  oneOfTone,
  parseAction,
  parseBlock,
} from "./blockTree";
import { decodeJson, isRow, type Row } from "./wire";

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
  return decoded.flatMap((item) => parseBundle(item) ?? []);
}

function parseBundle(value: unknown): UIBundle | null {
  if (!isRow(value)) {
    return null;
  }
  const kind = stringOf(value, "kind");
  if (kind === null || kind === "" || !isRow(value.declaration)) {
    return null;
  }
  const declaration = value.declaration;
  const views = parseViews(declaration);
  return {
    kind,
    declaration: {
      brand: stringOf(declaration, "brand") ?? "",
      rail: parseRail(declaration, views),
      views,
      settings: parseSettings(declaration),
      panels: parsePanels(declaration),
      menus: parseMenus(declaration),
      palette: listOf(declaration, "palette")
        .flatMap((item) => parseAction(item) ?? [])
        .slice(0, maxSurfaceItems),
      status: parseStatus(declaration, views),
      notices: parseNotices(declaration),
      widgets: parseWidgets(declaration),
    },
    icons: parseIcons(value.icons),
  };
}

function parseViews(declaration: Row): UIView[] {
  return listOf(declaration, "views").flatMap((item) => {
    if (!isRow(item)) {
      return [];
    }
    const id = stringOf(item, "id");
    const title = stringOf(item, "title");
    if (!nonEmpty(id) || !nonEmpty(title)) {
      return [];
    }
    return [{ id, title, params: stringsOf(item, "params"), root: parseBlock(item.root) }];
  });
}

function parseRail(declaration: Row, views: UIView[]): UIRailEntry[] {
  return listOf(declaration, "rail").flatMap((item) => {
    if (!isRow(item)) {
      return [];
    }
    const id = stringOf(item, "id");
    const label = stringOf(item, "label");
    const opens = stringOf(item, "opens");
    if (!nonEmpty(id) || !nonEmpty(label) || !nonEmpty(opens)) {
      return [];
    }
    if (!views.some((view) => view.id === opens)) {
      return [];
    }
    return [
      {
        id,
        label,
        description: optionalString(item, "description"),
        icon: optionalString(item, "icon"),
        order: optionalNumber(item, "order"),
        opens,
        badge: parseBoundStat(label, item.badge),
      },
    ];
  });
}

function parseBoundStat(title: string, bind: unknown): BlockNode | null {
  const root = parseBlock({ type: "stat", title, bind });
  return root === null || root.bind === null ? null : root;
}

function parseSettings(declaration: Row): UISettingsPage[] {
  return listOf(declaration, "settings").flatMap((item) => {
    if (!isRow(item)) {
      return [];
    }
    const id = stringOf(item, "id");
    const title = stringOf(item, "title");
    if (!nonEmpty(id) || !nonEmpty(title)) {
      return [];
    }
    return [
      {
        id,
        title,
        icon: optionalString(item, "icon"),
        order: optionalNumber(item, "order"),
        settings: stringsOf(item, "settings"),
        root: parseBlock(item.root),
      },
    ];
  });
}

function parsePanels(declaration: Row): UIPanel[] {
  return listOf(declaration, "panels")
    .flatMap((item) => {
      if (!isRow(item)) {
        return [];
      }
      const id = stringOf(item, "id");
      const title = stringOf(item, "title");
      const object = objectOf(item.object);
      const root = parseBlock(item.root);
      if (!nonEmpty(id) || !nonEmpty(title) || object === null || root === null) {
        return [];
      }
      return [{ id, title, icon: optionalString(item, "icon"), object, root }];
    })
    .slice(0, maxSurfaceItems);
}

function parseMenus(declaration: Row): UIMenuItem[] {
  return listOf(declaration, "menus")
    .flatMap((item) => {
      if (!isRow(item)) {
        return [];
      }
      const object = objectOf(item.object);
      const action = parseAction(item.action);
      if (object === null || action === null) {
        return [];
      }
      return [{ object, action }];
    })
    .slice(0, maxSurfaceItems);
}

function objectOf(value: unknown): UIObject | null {
  return typeof value === "string" && (uiObjects as readonly string[]).includes(value)
    ? (value as UIObject)
    : null;
}

function parseStatus(declaration: Row, views: UIView[]): UIStatusItem[] {
  return listOf(declaration, "status")
    .flatMap((item) => {
      if (!isRow(item)) {
        return [];
      }
      const id = stringOf(item, "id");
      const label = stringOf(item, "label");
      if (!nonEmpty(id) || !nonEmpty(label)) {
        return [];
      }
      const root = parseBoundStat(label, item.bind);
      if (root === null) {
        return [];
      }
      const opens = optionalString(item, "opens");
      return [
        {
          id,
          label,
          icon: optionalString(item, "icon"),
          opens: views.some((view) => view.id === opens) ? opens : "",
          root,
        },
      ];
    })
    .slice(0, maxSurfaceItems);
}

function parseNotices(declaration: Row): UINoticeCategory[] {
  return listOf(declaration, "notices")
    .flatMap((item) => {
      if (!isRow(item)) {
        return [];
      }
      const id = stringOf(item, "id");
      const label = stringOf(item, "label");
      if (!nonEmpty(id) || !nonEmpty(label)) {
        return [];
      }
      return [
        {
          id,
          label,
          icon: optionalString(item, "icon"),
          tone: oneOfTone(optionalString(item, "tone")),
        },
      ];
    })
    .slice(0, maxSurfaceItems);
}

function parseWidgets(declaration: Row): UIWidget[] {
  return listOf(declaration, "widgets")
    .flatMap((item) => {
      if (!isRow(item)) {
        return [];
      }
      const id = stringOf(item, "id");
      const title = stringOf(item, "title");
      const root = parseBlock(item.root);
      if (!nonEmpty(id) || !nonEmpty(title) || root === null) {
        return [];
      }
      return [{ id, title, icon: optionalString(item, "icon"), root }];
    })
    .slice(0, maxSurfaceItems);
}

function parseIcons(value: unknown): Record<string, string> {
  if (!isRow(value)) {
    return {};
  }
  const icons: Record<string, string> = {};
  for (const [name, svg] of Object.entries(value)) {
    if (name.endsWith(".svg") && typeof svg === "string") {
      icons[name] = svg;
    }
  }
  return icons;
}

function listOf(row: Row, key: string): unknown[] {
  const value = row[key];
  return Array.isArray(value) ? value : [];
}

function stringsOf(row: Row, key: string): string[] {
  return listOf(row, key).filter((item): item is string => typeof item === "string");
}

function stringOf(row: Row, key: string): string | null {
  const value = row[key];
  return typeof value === "string" ? value : null;
}

function optionalString(row: Row, key: string): string {
  return stringOf(row, key) ?? "";
}

function optionalNumber(row: Row, key: string): number {
  const value = row[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function nonEmpty(value: string | null): value is string {
  return value !== null && value !== "";
}
