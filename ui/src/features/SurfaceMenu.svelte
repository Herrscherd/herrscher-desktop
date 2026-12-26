<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, Icon, Kbd, Listbox, ListboxOption, ListboxState, MenuDialog, MousePointerClick, PaletteHint, Separator, Stack, Text } from "../lib/ui";
import { daemonResource, readAbandonMilliseconds } from "../model/daemonResource.svelte";
import { installedEditor } from "../model/editor";
import { loadChangesSummary } from "../model/review";
import type { Session } from "../model/sessions";
import { type SurfaceId, surfaceKeyOf, surfaceLetters, surfaceRows } from "../model/surfaceMenu";
import { surfaceGlyphs } from "./surfaceGlyphs";

interface Props {
  session: Session;
  daemonOnline: boolean;
  editableFolder: string | null;
  menuKeys: string[];
  onopen: (surface: SurfaceId, whole: boolean) => void;
  onclose: () => void;
}

let { session, daemonOnline, editableFolder, menuKeys, onopen, onclose }: Props = $props();

const { language, t } = useLocale();
const list = new ListboxState();
let editor = $state<string | null>(null);
const changesRead = daemonResource(() => loadChangesSummary(session.name, language), {
  online: () => daemonOnline,
  key: () => session.name,
  abandonAfter: readAbandonMilliseconds,
});
const rows = $derived(surfaceRows({ session, changes: changesRead.value, editableFolder, editor }, t));
const optionPrefix = "surface-menu-";

$effect(() => {
  void installedEditor().then((found) => {
    editor = found;
  });
});

function openRow(id: SurfaceId, whole: boolean) {
  if (rows.some((row) => row.id === id && row.available)) {
    onopen(id, whole);
  }
}

function onkey(event: KeyboardEvent): boolean {
  const press = surfaceKeyOf(event);
  if (press === null) {
    return false;
  }
  const id = press.kind === "surface" ? press.id : rows.find((row) => optionPrefix + row.id === list.activeId)?.id;
  if (id !== undefined) {
    openRow(id, press.whole);
  }
  return true;
}
</script>

<MenuDialog id="surface-menu" title={t("surfaces.open")} aside={t("surfaceMenu.beside")} {onclose} {onkey}>
  <Listbox id="surface-menu-list" label={t("surfaces.open")} {list} tabbable unbounded>
    {#each rows as row, index (row.id)}
      {#if row.id === "editor"}
        <Stack paddingCss="var(--space-4) 0"><Separator /></Stack>
      {/if}
      <ListboxOption id={optionPrefix + row.id} {index} fid={`surface-row-${row.id}`} selected={false} slim tall disabled={!row.available} onchoose={() => onopen(row.id, false)}>
        <Icon glyph={surfaceGlyphs[row.id]} size={15} tone={list.activeId === optionPrefix + row.id ? "fg" : "mu"} />
        <Stack direction="row" gap={2} align="center" grow>
          <Text size="md" wrap="nowrap">{t(`surfaceMenu.${row.id}`)}</Text>
          <Text size="md" tone="di" truncate>{row.detail}</Text>
        </Stack>
        {#if row.driven}
          <Stack paddingCss="0 var(--space-4) 0 0">
            <Chip icon={MousePointerClick} iconSize={11}>{t("surfaceMenu.drivenChip")}</Chip>
          </Stack>
        {/if}
        <Kbd>{surfaceLetters[row.id]}</Kbd>
      </ListboxOption>
    {/each}
  </Listbox>
  {#snippet footer()}
    <PaletteHint keys={menuKeys} label={t("surfaceMenu.footer.menu")} />
    <PaletteHint keys={[t("keys.shift"), t("keys.enter")]} label={t("surfaceMenu.footer.whole")} />
  {/snippet}
</MenuDialog>
