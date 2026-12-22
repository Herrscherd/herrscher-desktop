<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../../i18n/context";
import { Button, Popover, Stack, Text, TextField } from "../../lib/ui";
import { failureDetail } from "../../model/failure";
import type { Gallery } from "../../model/gallery.svelte";
import { imageFiles } from "../../model/imageFiles";

interface Props {
  gallery: Gallery;
  folder?: boolean;
  trigger: Snippet<[boolean, () => void]>;
}

let { gallery, folder = false, trigger: opener }: Props = $props();

const { t } = useLocale();
let open = $state(false);
let path = $state("");
let lot = $state("");
let problem = $state("");
const lotPattern = /^[^/\s]+\/[^/\s]+$/;
const label = $derived(folder ? t("gallery.importFolder") : t("gallery.addImage"));
const ready = $derived(path.trim() !== "" && lotPattern.test(lot.trim()) && !gallery.busy);

function toggle() {
  open = !open;
  problem = "";
  if (open) {
    lot = gallery.lot;
  }
}

function close() {
  open = false;
}

async function store() {
  problem = "";
  const found = await imageFiles(path.trim());
  if (!found.ok) {
    problem = t(`gallery.store.${found.code}`, { detail: found.detail });
    return;
  }
  const stored = await gallery.store(lot.trim(), found.files);
  if (stored === null) {
    return;
  }
  if (gallery.actionFailure !== null) {
    problem = t("gallery.store.partial", {
      stored,
      total: found.files.length,
      detail: failureDetail(gallery.actionFailure, t),
    });
    return;
  }
  path = "";
  close();
}
</script>

<Popover {open} {label} width={320} fixed padded hugging onclose={close}>
  {#snippet trigger()}
    {@render opener(open, toggle)}
  {/snippet}
  <Stack gap={2}>
    <Text size="sm" tone="mu">{folder ? t("gallery.store.folderHint") : t("gallery.store.fileHint")}</Text>
    <TextField
      bind:value={path}
      label={folder ? t("gallery.store.folder") : t("gallery.store.file")}
      placeholder={folder ? t("gallery.store.folderExample") : t("gallery.store.fileExample")}
      focusOnMount
    />
    <TextField bind:value={lot} label={t("gallery.store.lot")} placeholder={t("gallery.store.lotExample")} />
    {#if problem !== ""}
      <Text size="sm" tone="err" role="alert" wrap="anywhere">{problem}</Text>
    {/if}
    <Stack direction="row" justify="end">
      <Button variant="primary" size="sm" disabled={!ready} onclick={store}>{t("gallery.store.confirm")}</Button>
    </Stack>
  </Stack>
</Popover>
