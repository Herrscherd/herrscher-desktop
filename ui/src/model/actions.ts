import type { MessageKey } from "../i18n";
import type { BuiltinShortcutId } from "./commandShortcuts";

export type ActionScope =
  | "global"
  | "sessions"
  | "review"
  | "fleet"
  | "agents"
  | "settings"
  | "subagents"
  | "firstRun";

export interface Availability {
  hasSelection: boolean;
  offered?: readonly string[];
}

const guards = {
  always: () => true,
  selection: ({ hasSelection }) => hasSelection,
  offered: ({ offered = [] }, action) => offered.includes(action),
} satisfies Record<string, (availability: Availability, action: string) => boolean>;

export type ActionGuard = keyof typeof guards;

interface ActionDeclaration {
  label: MessageKey;
  scope: ActionScope;
  palette: boolean;
  guard: ActionGuard;
}

export const actionDeclarations = {
  newSession: {
    label: "palette.action.newSession",
    scope: "global",
    palette: true,
    guard: "always",
  },
  reconnect: { label: "palette.action.reconnect", scope: "global", palette: true, guard: "always" },
  toggleFocus: {
    label: "palette.action.toggleFocus",
    scope: "sessions",
    palette: true,
    guard: "selection",
  },
  togglePanel: {
    label: "palette.action.togglePanel",
    scope: "global",
    palette: true,
    guard: "always",
  },
  openSurface: { label: "surfaces.open", scope: "sessions", palette: true, guard: "selection" },
  reviewFiles: {
    label: "palette.action.reviewFiles",
    scope: "review",
    palette: true,
    guard: "offered",
  },
  reviewGit: {
    label: "palette.action.reviewGit",
    scope: "review",
    palette: true,
    guard: "offered",
  },
  reviewComment: {
    label: "palette.action.reviewComment",
    scope: "review",
    palette: true,
    guard: "offered",
  },
  reviewExpand: {
    label: "palette.action.reviewExpand",
    scope: "review",
    palette: true,
    guard: "offered",
  },
  reviewLayout: {
    label: "palette.action.reviewLayout",
    scope: "review",
    palette: true,
    guard: "offered",
  },
  reviewCommits: {
    label: "palette.action.reviewCommits",
    scope: "review",
    palette: true,
    guard: "offered",
  },
  reviewDiscard: {
    label: "palette.action.reviewDiscard",
    scope: "review",
    palette: true,
    guard: "offered",
  },
  reviewSendAgent: {
    label: "palette.action.reviewSendAgent",
    scope: "review",
    palette: true,
    guard: "offered",
  },
  palette: { label: "shortcuts.palette", scope: "global", palette: false, guard: "always" },
  zoomIn: { label: "appearance.zoomIn", scope: "global", palette: false, guard: "always" },
  zoomOut: { label: "appearance.zoomOut", scope: "global", palette: false, guard: "always" },
  zoomReset: { label: "appearance.zoomReset", scope: "global", palette: false, guard: "always" },
} as const satisfies Record<string, ActionDeclaration>;

export type ActionId = keyof typeof actionDeclarations;

export type ScreenActionId = {
  [Action in ActionId]: (typeof actionDeclarations)[Action]["guard"] extends "offered"
    ? Action
    : never;
}[ActionId];

export type ShellActionId = Exclude<ActionId, ScreenActionId>;

export function isScreenAction(action: ActionId): action is ScreenActionId {
  return actionDeclarations[action].guard === "offered";
}

export const shortcutActions = {
  palette: "palette",
  focus: "toggleFocus",
  surfaces: "openSurface",
  zoomIn: "zoomIn",
  zoomOut: "zoomOut",
  zoomReset: "zoomReset",
} as const satisfies Record<BuiltinShortcutId, ActionId>;

export function shortcutLabelOf(id: BuiltinShortcutId): MessageKey {
  return actionDeclarations[shortcutActions[id]].label;
}

export function shortcutOfAction(action: ActionId): BuiltinShortcutId | null {
  const entry = Object.entries(shortcutActions).find(([, bound]) => bound === action);
  return entry === undefined ? null : (entry[0] as BuiltinShortcutId);
}

export function paletteActionsIn(view: string, availability: Availability): ActionId[] {
  return (Object.keys(actionDeclarations) as ActionId[]).filter((action) => {
    const declaration = actionDeclarations[action];
    return (
      declaration.palette &&
      (declaration.scope === "global" || declaration.scope === view) &&
      guards[declaration.guard](availability, action)
    );
  });
}
