<script lang="ts">
import { type Snippet, tick, untrack } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Button,
  Chip,
  Icon,
  IconButton,
  Kbd,
  MenuItem,
  MenuList,
  nativeIcons,
  PanelRightOpen,
  Popover,
  SearchField,
  Stack,
  Text,
} from "../lib/ui";
import { fixtureOverlay } from "../model/fixtureOverlay";
import type { RailEntry } from "../model/registry";
import type { Registry } from "../model/registry.svelte";

interface TriggerState {
  open: boolean;
  toggle: () => void;
}

interface Props {
  registry: Registry;
  oncreateapp: () => void;
  side?: "below" | "right" | undefined;
  edge?: HTMLElement | undefined;
  trigger?: Snippet<[TriggerState]> | undefined;
}

let { registry, oncreateapp, side = "below", edge = undefined, trigger: customTrigger }: Props = $props();

const { t, label } = useLocale();
let open = $state(untrack(() => side === "right") && (fixtureOverlay()?.surfaces ?? false));
let wrapper = $state<HTMLDivElement | undefined>(undefined);
let query = $state("");

const needle = $derived(query.trim().toLocaleLowerCase());
const matching = $derived(
  registry.rail.filter((entry) => label(entry.text).toLocaleLowerCase().includes(needle)),
);
const inRail = $derived(matching.filter((entry) => !entry.hidden));
const available = $derived(matching.filter((entry) => entry.hidden));

function glyphOf(entry: RailEntry) {
  return entry.icon.kind === "native" ? nativeIcons[entry.icon.name] : undefined;
}

function svgOf(entry: RailEntry) {
  return entry.icon.kind === "svg" ? entry.icon.svg : undefined;
}

function hide() {
  open = false;
  query = "";
}

function toggle() {
  if (open) {
    hide();
  } else {
    open = true;
    void tick().then(() => wrapper?.querySelector<HTMLElement>("[role='dialog'] input")?.focus());
  }
}

function openSurface(entry: RailEntry) {
  hide();
  if (!registry.isRouteActive(entry.route)) {
    registry.open(entry.route);
  }
}

function add(entry: RailEntry) {
  void registry.setHidden(entry.id, false);
}

function createApp() {
  hide();
  oncreateapp();
}

function within(target: EventTarget | null): boolean {
  return target instanceof Node && wrapper !== undefined && wrapper.contains(target);
}

function onwindowpointerdown(event: PointerEvent) {
  if (open && !within(event.target)) {
    hide();
  }
}
</script>

<svelte:window onpointerdown={onwindowpointerdown} />

<Popover
  bind:wrapper
  open={open}
  label={t("surfaces.label")}
  fid="surface-popover"
  width={400}
  {side}
  {edge}
  flush
  onclose={hide}
>
  {#snippet trigger()}
    {#if customTrigger}
      {@render customTrigger({ open, toggle })}
    {:else}
      <IconButton glyph={PanelRightOpen} label={t("surfaces.open")} active={open} onclick={toggle} />
    {/if}
  {/snippet}
  {#snippet header()}
    <Stack direction="row" align="center" gapCss="10px" grow>
      <SearchField bind:value={query} label={t("surfaces.search")} placeholder={t("surfaces.search")} />
      <Kbd>{t("composer.escape")}</Kbd>
    </Stack>
  {/snippet}
  <Stack direction="column" paddingCss="4px">
  {#if inRail.length > 0}
    <Text size="xs" tone="di">{t("surfaces.inRail")}</Text>
  {/if}
  <MenuList>
    {#each inRail as entry (entry.id)}
      <MenuItem>
        {#snippet leading()}
          <Icon glyph={glyphOf(entry)} svg={svgOf(entry)} size={14} tone="tx" />
        {/snippet}
        <Stack direction="column" gapCss="2px" minWidthCss="0">
          <Text tone="fg" size="md">{label(entry.text)}</Text>
          {#if entry.description}
            <Text size="xs" tone="di">{label(entry.description)}</Text>
          {/if}
        </Stack>
        {#snippet trailing()}
          <Button variant="ghost" size="sm" onclick={() => openSurface(entry)}>{t("surfaces.openRow")}</Button>
          <Chip tone="ok" size="xs">{t("surfaces.inRail")}</Chip>
        {/snippet}
      </MenuItem>
    {/each}
  </MenuList>
  {#if available.length > 0}
    <Text size="xs" tone="di">{t("surfaces.available")}</Text>
    <MenuList>
      {#each available as entry (entry.id)}
        <MenuItem>
          {#snippet leading()}
            <Icon glyph={glyphOf(entry)} svg={svgOf(entry)} size={14} tone="tx" />
          {/snippet}
          <Stack direction="column" gapCss="2px" minWidthCss="0">
            <Text tone="fg" size="md">{label(entry.text)}</Text>
            {#if entry.description}
              <Text size="xs" tone="di">{label(entry.description)}</Text>
            {/if}
          </Stack>
          {#snippet trailing()}
            <Button variant="outline" size="sm" disabled={!registry.persistent} onclick={() => add(entry)}>
              {t("surfaces.add")}
            </Button>
          {/snippet}
        </MenuItem>
      {/each}
    </MenuList>
  {/if}
  {#if matching.length === 0}
    <Text size="sm" tone="di">{t("surfaces.empty")}</Text>
  {/if}
  </Stack>
  {#snippet footer()}
    <Stack direction="row" align="center" gapCss="8px">
      <Stack grow>
        <Text size="xs" tone="di">{t("surfaces.footer")}</Text>
      </Stack>
      <Button variant="ghost" size="sm" onclick={createApp}>{t("surfaces.createApp")}</Button>
    </Stack>
  {/snippet}
</Popover>
