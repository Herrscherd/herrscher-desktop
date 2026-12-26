<script lang="ts">
import { onDestroy, type Snippet, tick, untrack } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Button,
  Chip,
  Icon,
  Kbd,
  MenuItem,
  MenuList,
  nativeIcons,
  Plus,
  Popover,
  Puzzle,
  RailItem,
  SearchField,
  Stack,
  SvgMark,
  Text,
} from "../lib/ui";
import type { RailEntry } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import { pickerSections, type SurfacePickerState } from "../model/surfacePicker.svelte";

interface Props {
  registry: Registry;
  picker: SurfacePickerState;
  oncreateapp: () => void;
}

let { registry, picker, oncreateapp }: Props = $props();

const { t, label } = useLocale();
let wrapper = $state<HTMLDivElement | undefined>(undefined);

const sections = $derived(pickerSections(registry.rail, picker.query, label));

function brandOf(entry: RailEntry): string | null {
  return entry.text.kind === null ? null : registry.brandMark(entry.text.kind);
}

function glyphOf(entry: RailEntry) {
  return entry.icon.kind === "native" ? nativeIcons[entry.icon.name] : undefined;
}

function svgOf(entry: RailEntry) {
  return entry.icon.kind === "svg" ? entry.icon.svg : undefined;
}

function hide() {
  picker.hide();
}

let wasOpen = untrack(() => picker.open);

$effect(() => {
  const opening = picker.open && !wasOpen;
  wasOpen = picker.open;
  if (opening) {
    void tick().then(() => wrapper?.querySelector<HTMLElement>("[role='dialog'] input")?.focus());
  }
});

function add(entry: RailEntry) {
  void registry.setHidden(entry.id, false);
}

function createApp() {
  hide();
  oncreateapp();
}

onDestroy(() => picker.hide());
</script>

{#snippet heading(text: string)}
  <Text as="div" size="xs" weight={500} tone="di" paddingCss="var(--space-6) var(--space-8) var(--space-3)">{text}</Text>
{/snippet}

{#snippet shownChip(_entry: RailEntry)}
  <Chip tone="ok" size="xs">{t("surfaces.inRailChip")}</Chip>
{/snippet}

{#snippet addButton(entry: RailEntry)}
  <Button
    variant="outline"
    size="sm"
    disabled={!registry.persistent}
    label={t("surfaces.addNamed", { name: label(entry.text) })}
    onclick={() => add(entry)}
  >
    {t("surfaces.add")}
  </Button>
{/snippet}

{#snippet row(entry: RailEntry, action: Snippet<[RailEntry]>)}
  {@const brand = brandOf(entry)}
  <MenuItem density="picker">
    {#snippet leading()}
      {#if brand === null}
        <Icon glyph={glyphOf(entry)} svg={svgOf(entry)} size={14} tone="tx" />
      {:else}
        <SvgMark svg={brand} size={14} />
      {/if}
    {/snippet}
    <Text size="md" leading="tight">{label(entry.text)}</Text>
    {#if entry.description}
      <Text size="xs" tone="di" leading="tight" truncate>{label(entry.description)}</Text>
    {/if}
    {#snippet trailing()}
      {@render action(entry)}
    {/snippet}
  </MenuItem>
{/snippet}

<Popover
  bind:wrapper
  id="surface-picker"
  open={picker.open}
  label={t("surfaces.label")}
  fid="surface-popover"
  width={400}
  flush
  beside
  onclose={hide}
>
  {#snippet trigger()}
    <RailItem
      id="rail-surfaces"
      glyph={Plus}
      dim
      label={t("surfaces.label")}
      active={picker.open}
      expanded={picker.open}
      popup
      controls="surface-picker"
      onclick={() => picker.toggle()}
    />
  {/snippet}
  {#snippet header()}
    <Stack direction="row" align="center" gapCss="var(--space-8)" grow>
      <SearchField bare bind:value={picker.query} label={t("surfaces.search")} placeholder={t("surfaces.search")} />
      <Kbd>{t("composer.escape")}</Kbd>
    </Stack>
  {/snippet}
  <Stack direction="column" paddingCss="var(--space-4)">
    {#if sections.inRail.length > 0}
      {@render heading(t("surfaces.inRail"))}
      <MenuList>
        {#each sections.inRail as entry (entry.id)}
          {@render row(entry, shownChip)}
        {/each}
      </MenuList>
    {/if}
    {#if sections.available.length > 0}
      {@render heading(t("surfaces.available"))}
      <MenuList>
        {#each sections.available as entry (entry.id)}
          {@render row(entry, addButton)}
        {/each}
      </MenuList>
    {/if}
    {#if sections.inRail.length === 0 && sections.available.length === 0}
      <Text size="sm" tone="di" paddingCss="var(--space-8)">{t("surfaces.empty")}</Text>
    {/if}
  </Stack>
  {#snippet footer()}
    <Stack direction="row" align="center" gapCss="var(--space-8)" grow>
      <Stack grow>
        <Text size="xs" tone="di">{t("surfaces.footer")}</Text>
      </Stack>
      <Button variant="ghostText" size="sm" icon={Puzzle} iconSize={12} onclick={createApp}>{t("surfaces.createApp")}</Button>
    </Stack>
  {/snippet}
</Popover>
