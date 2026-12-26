<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, Dot, EmptyState, Icon, IconButton, Plus, panelElementId, Spacer, SquareTerminal, Stack, TabPanel, Tabs, TerminalOutput, Text, tabElementId } from "../lib/ui";
import type { TerminalsSurface } from "../model/sessionSurfaces";

interface Props {
  terminals: TerminalsSurface;
  hostText: string;
  busy: boolean;
  onopen: () => void;
}

let { terminals, hostText, busy, onopen }: Props = $props();

const { t } = useLocale();
const tabsId = "session-terminals";
let requested = $state("");
const shown = $derived(terminals.items.find((terminal) => terminal.id === requested) ?? terminals.items[0] ?? null);
</script>

{#snippet lead()}
  <Icon glyph={SquareTerminal} size={13} />
{/snippet}
{#snippet trail(id: string)}
  {@const terminal = terminals.items.find((item) => item.id === id)}
  {#if terminal?.driven}
    <Chip tone="agent" size="xs">{t("surfacePanel.agent")}</Chip>
  {:else if terminal?.running}
    <Dot tone="ok" label={t("surfacePanel.running")} />
  {/if}
{/snippet}

<Stack direction="row" gapCss="var(--space-2)" align="center" divided underlined height="var(--size-34)" paddingCss="0 var(--space-8)">
  {#if shown !== null}
    <Tabs
      id={tabsId}
      label={t("surfacePanel.terminals")}
      variant="flat"
      compact
      tabs={terminals.items.map(({ id, title }) => ({ id, label: title }))}
      active={shown.id}
      onselect={(id) => (requested = id)}
      {lead}
      {trail}
    />
  {/if}
  <IconButton glyph={Plus} label={t("surfacePanel.newTerminal")} size="sm" glyphSize={14} disabled={busy || !terminals.canOpen} onclick={onopen} />
  <Spacer />
  <Text size="xs" tone="di" truncate paddingCss="0 var(--space-6) 0 0">{hostText}</Text>
</Stack>
{#if shown === null}
  <EmptyState glyph={SquareTerminal} title={t("surfacePanel.noTerminal")} />
{:else}
  <TabPanel id={panelElementId(tabsId)} labelledBy={tabElementId(tabsId, shown.id)} grow>
    <TerminalOutput label={t("surfacePanel.terminalOutput", { title: shown.title })} output={shown.output} cursor={shown.cursor} />
  </TabPanel>
{/if}
