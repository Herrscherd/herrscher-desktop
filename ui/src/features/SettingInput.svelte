<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Checkbox, Segmented, Select, SettingRow, Stack, Switch, Text, TextField } from "../lib/ui";
import { pluginText } from "../model/blockText";
import {
  multiValues,
  type SettingCurrent,
  type SettingError,
  type SettingSpec,
  toggleChoice,
} from "../model/pluginSettings";

interface Props {
  kind: string;
  spec: SettingSpec;
  value?: string;
  clearing: boolean;
  current: SettingCurrent | undefined;
  error: SettingError | null;
  readonly: boolean;
  onclear: (clear: boolean) => void;
}

let {
  kind,
  spec,
  value = $bindable(""),
  clearing,
  current,
  error,
  readonly,
  onclear,
}: Props = $props();

const { t, tp } = useLocale();

const title = $derived(pluginText(spec.label, (key) => tp(kind, key)));
const help = $derived(pluginText(spec.help, (key) => tp(kind, key)));
const choiceOptions = $derived(
  spec.choices.map((choice) => ({ value: choice.value, label: tp(kind, choice.label) })),
);
const readonlyText = $derived(value === "" ? t("pluginSettings.readonly.none") : value);
</script>

{#snippet control()}
  <Stack direction="column" gap={2}>
    {#if spec.secret}
      <Stack direction="row" gap={2} align="center">
        <Text size="sm" tone={current?.set === true ? "ok" : "di"}>
          {current?.set === true ? t("pluginSettings.secret.set") : t("pluginSettings.secret.unset")}
        </Text>
        {#if !readonly && !clearing && current?.set === true}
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
      <Text size="sm" tone="mu" mono>{readonlyText}</Text>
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

<SettingRow title={title} description={help} {control} divided />
