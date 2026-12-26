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
import { shortcutKeysOf, shortcutOf } from "../model/commandShortcuts";
import { editableFolder, openInEditor } from "../model/editor";
import { terminalCommand } from "../model/follow";
import { settingsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import type { Session } from "../model/sessions";
import type { SurfacePickerState } from "../model/surfacePicker.svelte";
import type { Workspace } from "../model/workspace.svelte";
import FollowMenu from "./FollowMenu.svelte";

interface Props {
  session: Session;
  workspace: Workspace;
  registry: Registry;
  surfaces: SurfacePickerState;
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
  panelOpen,
  failure = $bindable(),
  ontogglepanel,
  onopenpalette,
  entries = [],
  children = undefined,
}: Props = $props();

const { t } = useLocale();
const paletteKeys = $derived(
  shortcutKeysOf(shortcutOf("palette", globalThis.navigator?.platform ?? "", registry.shortcuts), t),
);
const folder = $derived(editableFolder(session));

async function copyTerminal() {
  try {
    await navigator.clipboard.writeText(terminalCommand);
    failure = "";
  } catch {
    failure = t("follow.copyFailed");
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
  onchanged={() => workspace.refresh()}
  onconfigure={() => registry.open(settingsRoute("passerelles"))}
  {registry}
/>
{@render children?.()}
<IconButton
  glyph={PanelRightOpen}
  label={t("surfaces.open")}
  expanded={surfaces.open}
  expandedFill={false}
  controls="surface-picker"
  onclick={() => surfaces.toggle()}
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
