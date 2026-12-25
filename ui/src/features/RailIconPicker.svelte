<script lang="ts">
import { useLocale } from "../i18n/context";
import { FilePicker, Select, Text } from "../lib/ui";
import { nativeIconNames } from "../model/icons";
import type { Registry } from "../model/registry.svelte";
import { isIconFileSize, isPlainSvg } from "../model/svgPlain";

interface Props {
  registry: Registry;
  id: string;
  label: string;
}

let { registry, id, label }: Props = $props();

const importedIcon = "imported";

const { t } = useLocale();
const stored = $derived(registry.profile.rail.icons[id] ?? "");
const imported = $derived(stored !== "" && !nativeIconNames.some((name) => name === stored));
const choice = $derived(imported ? importedIcon : stored);
let refused = $state(false);

const options = $derived([
  { value: "", label: t("icons.default") },
  ...(imported ? [{ value: importedIcon, label: t("icons.imported") }] : []),
  ...nativeIconNames.map((name) => ({ value: name, label: name })),
]);

function pick(value: string) {
  if (value === choice) {
    return;
  }
  refused = false;
  void registry.setIcon(id, value === "" ? null : value);
}

async function upload(file: File) {
  const text = isIconFileSize(file.size) ? await file.text() : null;
  refused = text === null || !isPlainSvg(text);
  if (text !== null && !refused) {
    void registry.setIcon(id, text);
  }
}
</script>

{#if refused}
  <Text size="xs" tone="err">{t("icons.invalid")}</Text>
{/if}
<Select framed chevron width="var(--size-150)" bind:value={() => choice, pick} {label} groups={[{ label: null, options }]} />
<FilePicker label={t("icons.upload")} accept=".svg,image/svg+xml" onpick={upload} />
