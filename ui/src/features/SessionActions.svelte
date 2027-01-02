<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import {
  ActionMenu,
  CodeGlyph,
  IconButton,
  type MenuAction,
  PanelRight,
  PanelRightOpen,
  Search,
  Separator,
  SquareTerminal,
  Stack,
} from "../lib/ui";
import { type BuiltinShortcutId, shortcutKeysOf, shortcutOf } from "../model/commandShortcuts";
import { editableFolder, openInEditor } from "../model/editor";
import { terminalCommand } from "../model/follow";
import { settingsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import type { SessionSurfacesState } from "../model/sessionSurfacesState.svelte";
import type { Session } from "../model/sessions";
import type { SurfaceId } from "../model/surfaceMenu";
import type { Workspace } from "../model/workspace.svelte";
import FollowMenu from "./FollowMenu.svelte";
import SurfaceMenu from "./SurfaceMenu.svelte";

interface Props {
  session: Session;
  workspace: Workspace;
  registry: Registry;
  surfaces: SessionSurfacesState;
  onsurface: (surface: SurfaceId, whole: boolean) => void;
  panelOpen: boolean;
  failure: string;
  ontogglepanel: () => void;
  onopenpalette: () => void;
  entries?: MenuAction[];
  children?: Snippet | undefined;
}

let {
  session,
  workspace,
  registry,
  surfaces,
  onsurface,
  panelOpen,
  failure = $bindable(),
  ontogglepanel,
  onopenpalette,
  entries = [],
  children = undefined,
}: Props = $props();

const { t } = useLocale();
const paletteKeys = $derived(keysOf("palette"));
const folder = $derived(editableFolder(session));

function keysOf(shortcut: BuiltinShortcutId): string[] {
  return shortcutKeysOf(shortcutOf(shortcut, globalThis.navigator?.platform ?? "", registry.shortcuts), t);
}

async function copyTerminal() {
  try {
    await navigator.clipboard.writeText(terminalCommand);
    failure = "";
  } catch {
    failure = t("follow.copyFailed");
  }
}

function open(surface: SurfaceId, whole: boolean) {
  surfaces.menuOpen = false;
  if (surface !== "editor") {
    onsurface(surface, whole);
  } else if (folder !== null) {
    void edit(folder);
  }
}

async function edit(path: string) {
  const refusal = await openInEditor(path);
  failure = refusal === null ? "" : t(`follow.editor.${refusal.code}`, { detail: refusal.detail });
}
</script>

<FollowMenu
  {session}
  gatewayChecks={workspace.gatewayChecks}
  blocked={workspace.online ? undefined : t("daemon.awaitingLink")}
  onchanged={() => workspace.refresh()}
  onconfigure={() => registry.open(settingsRoute("passerelles"))}
  {registry}
/>
{@render children?.()}
<IconButton
  glyph={PanelRightOpen}
  label={t("surfaces.open")}
  expanded={surfaces.menuOpen}
  expandedFill={false}
  controls="surface-menu"
  onclick={() => (surfaces.menuOpen = true)}
/>
{#if folder !== null}
  <IconButton glyph={CodeGlyph} label={t("follow.editor")} onclick={() => edit(folder)} />
{/if}
<IconButton glyph={SquareTerminal} label={t("follow.terminal")} onclick={copyTerminal} />
<ActionMenu
  label={t("conversation.moreActions")}
  width={240}
  actions={[...entries, { label: t("palette.label"), glyph: Search, keys: paletteKeys, onselect: onopenpalette }]}
/>
<Stack direction="row" align="center" marginCss="0 var(--space-2)"><Separator orientation="vertical" length={18} /></Stack>
<IconButton
  glyph={PanelRight}
  label={panelOpen ? t("panel.hide") : t("panel.show")}
  active={panelOpen}
  onclick={ontogglepanel}
/>
{#if surfaces.menuOpen}
  <SurfaceMenu
    {session}
    daemonOnline={workspace.online}
    editableFolder={folder}
    menuKeys={keysOf("surfaces")}
    onopen={open}
    onclose={() => (surfaces.menuOpen = false)}
  />
{/if}
