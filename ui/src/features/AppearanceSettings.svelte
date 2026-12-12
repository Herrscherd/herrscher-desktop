<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Notice, Segmented, SettingRow, Stack, Switch, Text } from "../lib/ui";
import type { Registry } from "../model/registry.svelte";
import { type ThemeChoice, themeChoices } from "../model/theme";

interface Props {
  registry: Registry;
}

let { registry }: Props = $props();

const { t, label } = useLocale();
const themeLabels: Record<ThemeChoice, MessageKey> = {
  system: "theme.system",
  light: "theme.light",
  dark: "theme.dark",
};
const themeOptions = themeChoices.map((choice) => ({ value: choice, label: t(themeLabels[choice]) }));
</script>

<Stack direction="column" gap={4}>
  <SettingRow title={t("theme.label")}>
    {#snippet control()}
      <Segmented
        label={t("theme.label")}
        options={themeOptions}
        value={registry.theme}
        onselect={(choice) => void registry.setTheme(choice)}
      />
    {/snippet}
  </SettingRow>
  <Stack direction="column" gap={2}>
    <Text as="h3" size="sm" weight={600}>{t("appearance.railTitle")}</Text>
    <Text size="xs" tone="mu">{t("appearance.railDescription")}</Text>
  </Stack>
  {#each registry.rail.filter((entry) => entry.hideable) as entry (entry.id)}
    <SettingRow title={label(entry.text)}>
      {#snippet control()}
        <Switch
          checked={!entry.hidden}
          label={label(entry.text)}
          onchange={(shown) => void registry.setHidden(entry.id, !shown)}
        />
      {/snippet}
    </SettingRow>
  {/each}
  {#if registry.saveFailure !== null}
    <Notice lead={t("appearance.saveFailed")} />
  {/if}
  {#if registry.loaded && !registry.persistent}
    <Notice lead={t("appearance.notPersistent")} />
  {/if}
</Stack>
