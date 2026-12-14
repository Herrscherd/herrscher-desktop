<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, FilePicker, Select, Stack, Text } from "../lib/ui";
import { nativeIconNames } from "../model/icons";
import type { Registry } from "../model/registry.svelte";
import { isIconFileSize, isPlainSvg } from "../model/svgPlain";

interface Props {
  registry: Registry;
  id: string;
  label: string;
}

let { registry, id, label }: Props = $props();

const { t } = useLocale();
const stored = $derived(registry.profile.rail.icons[id] ?? "");
let choice = $state("");
let refused = $state(false);

$effect(() => {
  choice = nativeIconNames.some((name) => name === stored) ? stored : "";
});

$effect(() => {
  if (choice !== "" && choice !== stored) {
    void registry.setIcon(id, choice);
  }
});

const options = $derived([
  { value: "", label: t("icons.default") },
  ...nativeIconNames.map((name) => ({ value: name, label: name })),
]);

async function upload(file: File) {
  if (!isIconFileSize(file.size)) {
    refused = true;
    return;
  }
  const text = await file.text();
  if (!isPlainSvg(text)) {
    refused = true;
    return;
  }
  refused = false;
  choice = "";
  void registry.setIcon(id, text);
}

function reset() {
  refused = false;
  choice = "";
  void registry.setIcon(id, null);
}
</script>

<Stack direction="row" gap={2} align="center">
  <Select bind:value={choice} label={label} groups={[{ label: null, options }]} />
  <FilePicker label={t("icons.upload")} accept=".svg,image/svg+xml" onpick={upload} />
  <Button variant="ghost" size="sm" disabled={stored === ""} onclick={reset}>{t("icons.default")}</Button>
  {#if refused}
    <Text size="xs" tone="err">{t("icons.invalid")}</Text>
  {/if}
</Stack>
