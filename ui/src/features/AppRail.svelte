<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, MenuItem, MenuList, nativeIcons, Plus, Popover, Rail, RailItem } from "../lib/ui";
import { type RailEntry, shownRail } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import SurfacePicker from "./SurfacePicker.svelte";

interface Props {
  registry: Registry;
  running: number;
  firstRunEnabled: boolean;
  oncreateapp: () => void;
}

let { registry, running, firstRunEnabled, oncreateapp }: Props = $props();
let railElement: HTMLElement | undefined = $state();

const { t, label } = useLocale();
let menuFor = $state<string | null>(null);
const shown = $derived(shownRail(registry.rail));
const top = $derived(shown.filter((entry) => !entry.footer));
const bottom = $derived(shown.filter((entry) => entry.footer));

function glyphOf(entry: RailEntry) {
  return entry.icon.kind === "native" ? nativeIcons[entry.icon.name] : undefined;
}

function svgOf(entry: RailEntry) {
  return entry.icon.kind === "svg" ? entry.icon.svg : undefined;
}

function open(entry: RailEntry) {
  if (!registry.isRouteActive(entry.route)) {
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
  <RailItem
    id={`rail-${entry.id}`}
    glyph={glyphOf(entry)}
    svg={svgOf(entry)}
    label={entry.user ? t("userApps.railLabel", { label: label(entry.text) }) : label(entry.text)}
    own={entry.user}
    active={registry.isRouteActive(entry.route)}
    count={entry.id === "native.sessions" ? running : 0}
    disabled={entry.needsDaemon && !firstRunEnabled}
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

<Rail label={t("rail.label")} bind:element={railElement}>
  {#each top as entry (entry.id)}
    {@render item(entry)}
  {/each}
  {#snippet footer()}
    <SurfacePicker {registry} {oncreateapp} side="right" edge={railElement}>
      {#snippet trigger(picker)}
        <RailItem
          id="rail-add-app"
          glyph={Plus}
          label={t("surfaces.label")}
          expanded={picker.open}
          haspopup
          onclick={picker.toggle}
        />
      {/snippet}
    </SurfacePicker>
    {#each bottom as entry (entry.id)}
      {@render item(entry)}
    {/each}
  {/snippet}
</Rail>
