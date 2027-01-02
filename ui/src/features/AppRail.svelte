<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, MenuItem, MenuList, Popover, Rail, RailSeparator } from "../lib/ui";
import type { RailSignal } from "../model/railSignals";
import { isContributedAfterNative, type RailEntry, shownRail } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import type { SurfacePickerState } from "../model/surfacePicker.svelte";
import RailButton from "./RailButton.svelte";
import SurfacePicker from "./SurfacePicker.svelte";

interface Props {
  registry: Registry;
  signals: Record<string, RailSignal>;
  firstRunEnabled: boolean;
  blocked?: string | undefined;
  picker: SurfacePickerState;
  oncreateapp: () => void;
}

let { registry, signals, firstRunEnabled, blocked, picker, oncreateapp }: Props = $props();

const { t, label } = useLocale();
let menuFor = $state<string | null>(null);
const shown = $derived(shownRail(registry.rail));
const top = $derived(shown.filter((entry) => !entry.footer));
const bottom = $derived(shown.filter((entry) => entry.footer));

function open(entry: RailEntry) {
  if (!registry.isRouteActive(entry.route) || !registry.isRailActive(entry.route)) {
    registry.open(entry.route);
  }
}

function openMenu(event: MouseEvent, entry: RailEntry) {
  event.preventDefault();
  menuFor = entry.id;
}

function hide(entry: RailEntry) {
  menuFor = null;
  void registry.setHidden(entry.id, true);
}
</script>

{#snippet button(entry: RailEntry)}
  <RailButton
    {entry}
    active={registry.isRailActive(entry.route)}
    signal={signals[entry.id]}
    disabled={entry.needsDaemon && !firstRunEnabled}
    blocked={entry.needsDaemon ? blocked : undefined}
    onclick={() => open(entry)}
    oncontextmenu={(event) => openMenu(event, entry)}
  />
{/snippet}

{#snippet item(entry: RailEntry)}
  {#if entry.hideable}
    <Popover
      open={menuFor === entry.id}
      label={label(entry.text)}
      align="start"
      fixed
      onclose={() => {
        menuFor = null;
      }}
    >
      {#snippet trigger()}
        {@render button(entry)}
      {/snippet}
      <MenuList>
        <MenuItem>
          {#snippet leading()}{/snippet}
          {#snippet children()}
            <Button variant="ghost" size="sm" disabled={!registry.persistent} onclick={() => hide(entry)}>{t("rail.hide")}</Button>
          {/snippet}
        </MenuItem>
      </MenuList>
    </Popover>
  {:else}
    {@render button(entry)}
  {/if}
{/snippet}

<Rail label={t("rail.label")}>
  {#each top as entry, index (entry.id)}
    {#if isContributedAfterNative(top, index)}
      <RailSeparator />
    {/if}
    {@render item(entry)}
  {/each}
  <SurfacePicker {registry} {picker} {oncreateapp} />
  {#snippet footer()}
    {#each bottom as entry (entry.id)}
      {@render item(entry)}
    {/each}
  {/snippet}
</Rail>
