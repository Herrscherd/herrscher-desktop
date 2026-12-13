import type { BlockNode } from "./blockTree";
import type { UIBundle, UIObject, UIWidget } from "./contributions";
import type { Route } from "./registry";

export type PluginTranslate = (kind: string, key: string) => string;

export interface ContributedAction {
  key: string;
  label: string;
  view: string;
}

export interface ContributedStatus {
  key: string;
  label: string;
  root: BlockNode;
  route: Route | null;
}

export interface ContributedWidget {
  key: string;
  title: string;
  root: BlockNode;
}

export interface ContributedNotice {
  key: string;
  label: string;
  tone: string;
}

function keyOf(bundle: UIBundle, id: string): string {
  return `${bundle.kind}/${id}`;
}

function resolve(translate: PluginTranslate, kind: string, text: string): string {
  return text === "" ? "" : translate(kind, text);
}

function pluginRouteOf(view: string): Route {
  return { source: "plugin", view, params: {} };
}

export function paletteNavigationsOf(
  bundles: UIBundle[],
  translate: PluginTranslate,
): ContributedAction[] {
  return bundles.flatMap((bundle) =>
    bundle.declaration.palette
      .filter((action) => action.id !== "" && action.opens !== "")
      .map((action) => ({
        key: keyOf(bundle, action.id),
        label: resolve(translate, bundle.kind, action.label),
        view: action.opens,
      })),
  );
}

export function statusItemsOf(
  bundles: UIBundle[],
  translate: PluginTranslate,
): ContributedStatus[] {
  return bundles.flatMap((bundle) =>
    bundle.declaration.status.map((item) => ({
      key: keyOf(bundle, item.id),
      label: resolve(translate, bundle.kind, item.label),
      root: item.root,
      route: item.opens === "" ? null : pluginRouteOf(item.opens),
    })),
  );
}

export function widgetsOf(bundles: UIBundle[], translate: PluginTranslate): ContributedWidget[] {
  return bundles.flatMap((bundle) =>
    bundle.declaration.widgets.map((widget: UIWidget) => ({
      key: keyOf(bundle, widget.id),
      title: resolve(translate, bundle.kind, widget.title),
      root: widget.root,
    })),
  );
}

export function noticeCategoriesOf(
  bundles: UIBundle[],
  translate: PluginTranslate,
): ContributedNotice[] {
  return bundles.flatMap((bundle) =>
    bundle.declaration.notices.map((notice) => ({
      key: keyOf(bundle, notice.id),
      label: resolve(translate, bundle.kind, notice.label),
      tone: notice.tone,
    })),
  );
}

export interface ContributedObjectPanel {
  key: string;
  title: string;
  icon: string;
  root: BlockNode;
}

export function panelsOf(
  bundles: UIBundle[],
  object: UIObject,
  translate: PluginTranslate,
): ContributedObjectPanel[] {
  return bundles.flatMap((bundle) =>
    bundle.declaration.panels
      .filter((panel) => panel.object === object)
      .map((panel) => ({
        key: keyOf(bundle, panel.id),
        title: resolve(translate, bundle.kind, panel.title),
        icon: panel.icon,
        root: panel.root,
      })),
  );
}

export function menuNodesOf(bundles: UIBundle[], object: UIObject): BlockNode[] {
  return bundles.flatMap((bundle) =>
    bundle.declaration.menus
      .filter((item) => item.object === object)
      .map((item) => ({
        type: "card",
        title: "",
        text: "",
        empty: "",
        tone: "",
        href: "",
        bind: null,
        fields: [],
        actions: [item.action],
        children: [],
      })),
  );
}
