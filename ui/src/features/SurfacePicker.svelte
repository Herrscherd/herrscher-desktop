<script lang="ts">
import { tick } from "svelte";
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
  RailItem,
  SearchField,
  Stack,
  Text,
} from "../lib/ui";
import type { RailEntry } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import type { SurfacePickerState } from "../model/surfacePicker.svelte";

interface Props {
  registry: Registry;
  picker: SurfacePickerState;
  oncreateapp: () => void;
}

let { registry, picker, oncreateapp }: Props = $props();

const { t, label } = useLocale();
let wrapper = $state<HTMLDivElement | undefined>(undefined);

const needle = $derived(picker.query.trim().toLocaleLowerCase());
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
  picker.hide();
}

function toggle() {
  picker.toggle();
  if (picker.open) {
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
</script>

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
      label={t("surfaces.label")}
      active={picker.open}
      expanded={picker.open}
      popup
      controls="surface-picker"
      onclick={toggle}
    />
  {/snippet}
  {#snippet header()}
    <Stack direction="row" align="center" gapCss="var(--space-10)" grow>
      <SearchField bind:value={picker.query} label={t("surfaces.search")} placeholder={t("surfaces.search")} />
      <Kbd>{t("composer.escape")}</Kbd>
    </Stack>
  {/snippet}
  <Stack direction="column" paddingCss="var(--space-4)">
  {#if inRail.length > 0}
    <Text size="xs" tone="di">{t("surfaces.inRail")}</Text>
  {/if}
  <MenuList>
    {#each inRail as entry (entry.id)}
      <MenuItem>
        {#snippet leading()}
          <Icon glyph={glyphOf(entry)} svg={svgOf(entry)} size={14} tone="tx" />
        {/snippet}
        <Stack direction="column" gapCss="var(--space-2)" minWidthCss="0">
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
          <Stack direction="column" gapCss="var(--space-2)" minWidthCss="0">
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
    <Stack direction="row" align="center" gapCss="var(--space-8)">
      <Stack grow>
        <Text size="xs" tone="di">{t("surfaces.footer")}</Text>
      </Stack>
      <Button variant="ghost" size="sm" onclick={createApp}>{t("surfaces.createApp")}</Button>
    </Stack>
  {/snippet}
</Popover>
