<script lang="ts">
import { untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, EmptyState, Icon, IconButton, Link, Minimize2, Notice, PageFrame, Plus, panelElementId, Spacer, Stack, TabPanel, Tabs, Text, tabElementId, WorkPanel, X } from "../lib/ui";
import { daemonResource, readAbandonMilliseconds } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { reviewRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import { loadChangesSummary } from "../model/review";
import { loadSessionFiles } from "../model/sessionFiles";
import { noSurfaces } from "../model/sessionSurfaces";
import { hostTextOf, type Session } from "../model/sessions";
import { driveBrowser, openTerminal } from "../model/surfaceCommands";
import type { SurfaceLayout, SurfaceTab } from "../model/surfaceLayout";
import { linkedItemsOf } from "../model/surfaceMenu";
import type { Workspace } from "../model/workspace.svelte";
import BrowserSurfaceView from "./BrowserSurfaceView.svelte";
import ChangedFiles from "./ChangedFiles.svelte";
import PullRequestFields from "./PullRequestFields.svelte";
import { surfaceGlyphs } from "./surfaceGlyphs";
import TerminalDock from "./TerminalDock.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
  session: Session;
  layout: SurfaceLayout;
  overlay: boolean;
  onselect: (surface: SurfaceTab) => void;
  onadd: () => void;
  onshrink: () => void;
  onclose: () => void;
}

let { workspace, registry, session, layout, overlay, onselect, onadd, onshrink, onclose }: Props = $props();

const { language, t } = useLocale();
const tabsId = "session-surfaces";
const refreshMilliseconds = 30_000;
let busy = $state(false);
let failure = $state<Failure | null>(null);
const surfaces = $derived(session.surfaces ?? noSurfaces);
const links = $derived(linkedItemsOf(session));
const watchesPullRequest = $derived(layout.active === "pullRequest" && session.pullRequest !== null);
const changesRead = daemonResource(() => loadChangesSummary(session.name, language), {
  online: () => workspace.online && layout.active === "diff",
  key: () => session.name,
  abandonAfter: readAbandonMilliseconds,
});
const filesRead = daemonResource(() => loadSessionFiles(session.name, language), {
  online: () => workspace.online && layout.active === "files",
  key: () => session.name,
  abandonAfter: readAbandonMilliseconds,
});
const readFailures: Partial<Record<SurfaceTab, Failure | null>> = $derived({
  diff: changesRead.failure,
  files: filesRead.failure,
});
const shownFailure = $derived(failure ?? (layout.active === null ? null : (readFailures[layout.active] ?? null)));

$effect(() => {
  void session.name;
  failure = null;
});

$effect(() => changesRead.refreshEvery(refreshMilliseconds));
$effect(() => filesRead.refreshEvery(refreshMilliseconds));

$effect(() => {
  const target = watchesPullRequest ? session.name : null;
  untrack(() => workspace.watchPullRequests(target, target !== null));
  return () => untrack(() => workspace.watchPullRequests(null, false));
});

async function send(command: Promise<Failure | null>) {
  const target = session.name;
  busy = true;
  const refused = await command;
  busy = false;
  if (session.name === target) {
    failure = refused;
  }
}

function tabLabel(surface: SurfaceTab): string {
  return surface === "pullRequest" && session.pullRequest !== null
    ? `#${session.pullRequest.number}`
    : t(`surfaceMenu.${surface}`);
}
</script>

{#snippet lead(surface: SurfaceTab)}
  <Icon glyph={surfaceGlyphs[surface]} size={13} />
{/snippet}

{#snippet gone(surface: SurfaceTab | "terminal")}
  <EmptyState glyph={surfaceGlyphs[surface]} title={t("surfacePanel.gone")} />
{/snippet}

{#snippet content(surface: SurfaceTab)}
  {#if surface === "browser"}
    {#if surfaces.browser === null}
      {@render gone(surface)}
    {:else}
      <BrowserSurfaceView browser={surfaces.browser} {busy} onaction={(action) => void send(driveBrowser(session.name, action, language))} />
    {/if}
  {:else if surface === "device"}
    {#if surfaces.device === null}
      {@render gone(surface)}
    {:else if surfaces.device.frame === null}
      <EmptyState glyph={surfaceGlyphs.device} title={t("surfacePanel.noDeviceFrame")} description={surfaces.device.name} />
    {:else}
      <PageFrame source={surfaces.device.frame} label={t("surfacePanel.device", { name: surfaces.device.name })} />
    {/if}
  {:else}
    <Stack scrollY grow gapCss="var(--space-12)" paddingCss="var(--space-12) var(--space-14)">
      {#if surface === "diff"}
        {#if changesRead.value !== null}
          <ChangedFiles changes={changesRead.value} />
        {/if}
        <Stack direction="row">
          <Button variant="outline" size="sm" onclick={() => registry.open(reviewRoute("changes"))}>{t("surfacePanel.review")}</Button>
        </Stack>
      {:else if surface === "pullRequest"}
        <PullRequestFields pullRequest={workspace.pullRequests[session.name] ?? null} />
      {:else if surface === "files"}
        {#if filesRead.value !== null}
          <Stack gap={1}>
            {#each filesRead.value.files as path (path)}
              <Text fontSize="var(--fs-11-5)" mono truncate title={path}>{path}</Text>
            {:else}
              <Text size="sm" tone="di">{t("surfacePanel.noFiles")}</Text>
            {/each}
            {#if filesRead.value.truncated}
              <Text size="sm" tone="di">{t("surfacePanel.filesTruncated", { count: filesRead.value.files.length })}</Text>
            {/if}
          </Stack>
        {/if}
      {:else}
        <Stack gap={2}>
          {#each links as link, index (index)}
            <Stack direction="row" gap={2} align="center">
              <Text size="sm" truncate>{link.label}</Text>
              {#if link.url !== null}
                <Link href={link.url} label={t("surfacePanel.openLink", { label: link.label })}>{t("git.openLink")}</Link>
              {/if}
            </Stack>
          {:else}
            <Text size="sm" tone="di">{t("surfaceMenu.missing.links")}</Text>
          {/each}
        </Stack>
      {/if}
    </Stack>
  {/if}
{/snippet}

<WorkPanel fid="surface-panel" label={t("surfacePanel.label")} {overlay} whole={layout.whole} {onshrink}>
  <Stack direction="row" gapCss="var(--space-2)" align="center" underlined height="var(--size-36)" paddingCss="0 var(--space-8)">
    {#if layout.active !== null}
      <Tabs
        id={tabsId}
        label={t("surfacePanel.tabs")}
        variant="flat"
        tabs={layout.tabs.map((surface) => ({ id: surface, label: tabLabel(surface) }))}
        active={layout.active}
        {onselect}
        {lead}
      />
    {/if}
    <IconButton glyph={Plus} label={t("surfaces.open")} size="sm" glyphSize={14} onclick={onadd} />
    <Spacer />
    {#if layout.whole}
      <IconButton glyph={Minimize2} label={t("surfacePanel.shrink")} size="sm" onclick={onshrink} />
    {/if}
    <IconButton glyph={X} label={t("surfacePanel.close")} size="sm" glyphSize={14} onclick={onclose} />
  </Stack>
  {#if shownFailure !== null}
    <Notice lead={failureLead(shownFailure, t)} detail={failureDetail(shownFailure, t)} />
  {/if}
  {#if layout.active !== null}
    <TabPanel id={panelElementId(tabsId)} labelledBy={tabElementId(tabsId, layout.active)} grow docked={layout.terminal}>
      {@render content(layout.active)}
    </TabPanel>
  {/if}
  {#if layout.terminal}
    {#if surfaces.terminals === null}
      {@render gone("terminal")}
    {:else}
      <TerminalDock terminals={surfaces.terminals} hostText={hostTextOf(session, t)} {busy} onopen={() => void send(openTerminal(session.name, language))} />
    {/if}
  {/if}
</WorkPanel>
