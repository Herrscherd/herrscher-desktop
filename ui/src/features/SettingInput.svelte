<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Checkbox, Segmented, Select, SettingRow, Stack, Switch, Text, TextField } from "../lib/ui";
import { pluginText } from "../model/blockText";
import {
  multiValues,
  type SettingError,
  type SettingSpec,
  type ShownValue,
  toggleChoice,
} from "../model/pluginSettings";

interface Props {
  kind: string;
  spec: SettingSpec;
  title: string;
  value?: string;
  clearing: boolean;
  shown: ShownValue;
  error: SettingError | null;
  readonly: boolean;
  onclear: (clear: boolean) => void;
}

let {
  kind,
  spec,
  title,
  value = $bindable(""),
  clearing,
  shown,
  error,
  readonly,
  onclear,
}: Props = $props();

const { t, tp } = useLocale();

const help = $derived(pluginText(spec.help, (key) => tp(kind, key)));
const choiceOptions = $derived(
  spec.choices.map((choice) => ({ value: choice.value, label: tp(kind, choice.label) })),
);
const secretSet = $derived(shown.state === "secret" && shown.set);
const shownText = $derived(
  shown.state === "value" && shown.value !== "" ? shown.value : t("pluginSettings.readonly.none"),
);
</script>

{#snippet control()}
  <Stack direction="column" gap={2}>
    {#if spec.secret}
      <Stack direction="row" gap={2} align="center">
        <Text size="sm" tone={secretSet ? "ok" : "di"}>
          {#if shown.state === "unknown"}
            {t("pluginSettings.unknown")}
          {:else if secretSet}
            {t("pluginSettings.secret.set")}
          {:else}
            {t("pluginSettings.secret.unset")}
          {/if}
        </Text>
        {#if !readonly && !clearing && secretSet}
          <Button variant="outline" size="sm" onclick={() => onclear(true)}>{t("pluginSettings.secret.clear")}</Button>
        {/if}
        {#if clearing}
          <Text size="sm" tone="warn">{t("pluginSettings.secret.clearing")}</Text>
          <Button variant="ghost" size="sm" onclick={() => onclear(false)}>{t("pluginSettings.secret.keep")}</Button>
        {/if}
      </Stack>
      {#if !readonly && !clearing}
        <TextField
          secret
          bind:value
          label={title}
          placeholder={t("pluginSettings.secret.enter")}
        />
      {/if}
    {:else if readonly}
      <Text size="sm" tone="mu" mono>{shown.state === "unknown" ? t("pluginSettings.unknown") : shownText}</Text>
    {:else if spec.kind === "bool"}
      <Switch
        checked={value === "true"}
        label={title}
        onchange={(on) => {
          value = on ? "true" : "false";
        }}
      />
    {:else if spec.kind === "choice" && choiceOptions.length <= 4}
      <Segmented
        label={title}
        options={choiceOptions}
        {value}
        onselect={(next) => {
          value = next;
        }}
      />
    {:else if spec.kind === "choice"}
      <Select label={title} groups={[{ label: null, options: choiceOptions }]} bind:value />
    {:else if spec.kind === "multi"}
      <Stack direction="column" gap={1}>
        {#each spec.choices as choice (choice.value)}
          <Checkbox
            checked={multiValues(value).includes(choice.value)}
            label={tp(kind, choice.label)}
            onchange={(on) => {
              value = toggleChoice(value, spec.choices, choice.value, on);
            }}
          />
        {/each}
      </Stack>
    {:else}
      <TextField
        bind:value
        label={title}
        placeholder={spec.default}
        inputmode={spec.kind === "number" ? "decimal" : "text"}
      />
    {/if}
    {#if error !== null}
      <Text size="xs" tone="err">{t(`pluginSettings.invalid.${error}`)}</Text>
    {/if}
  </Stack>
{/snippet}

<SettingRow {title} description={help} {control} divided />
