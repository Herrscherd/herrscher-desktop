<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import { Ellipsis, IconButton, PanelRight, PanelRightOpen, Separator, SquareTerminal, Stack } from "../lib/ui";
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
  copyFailed: boolean;
  ontogglepanel: () => void;
  onopenpalette: () => void;
  children?: Snippet | undefined;
}

let {
  session,
  workspace,
  registry,
  surfaces,
  panelOpen,
  copyFailed = $bindable(),
  ontogglepanel,
  onopenpalette,
  children = undefined,
}: Props = $props();

const { t } = useLocale();

async function copyTerminal() {
  try {
    await navigator.clipboard.writeText(terminalCommand);
    copyFailed = false;
  } catch {
    copyFailed = true;
  }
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
  controls="surface-picker"
  onclick={() => surfaces.toggle()}
/>
<IconButton glyph={SquareTerminal} label={t("follow.terminal")} onclick={copyTerminal} />
<IconButton glyph={Ellipsis} label={t("conversation.moreActions")} onclick={onopenpalette} />
<Stack direction="row" align="center" marginCss="0 var(--space-2)"><Separator orientation="vertical" length={18} /></Stack>
<IconButton
  glyph={PanelRight}
  label={panelOpen ? t("panel.hide") : t("panel.show")}
  active={panelOpen}
  onclick={ontogglepanel}
/>
