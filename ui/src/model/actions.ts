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
}

const guards = {
  always: () => true,
  selection: ({ hasSelection }: Availability) => hasSelection,
} satisfies Record<string, (availability: Availability) => boolean>;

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
    scope: "sessions",
    palette: true,
    guard: "always",
  },
  palette: { label: "shortcuts.palette", scope: "global", palette: false, guard: "always" },
  zoomIn: { label: "appearance.zoomIn", scope: "global", palette: false, guard: "always" },
  zoomOut: { label: "appearance.zoomOut", scope: "global", palette: false, guard: "always" },
  zoomReset: { label: "appearance.zoomReset", scope: "global", palette: false, guard: "always" },
} as const satisfies Record<string, ActionDeclaration>;

export type ActionId = keyof typeof actionDeclarations;

export const shortcutActions = {
  palette: "palette",
  focus: "toggleFocus",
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
      guards[declaration.guard](availability)
    );
  });
}
