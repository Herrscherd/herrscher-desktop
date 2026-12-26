<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Card, SettingRow, Switch, Text, TextField } from "../lib/ui";
import {
  type AmountBounds,
  amountEdit,
  amountValue,
  type ConfigValues,
  flagValue,
  setConfigValue,
  unsetConfigValue,
} from "../model/configValues";
import type { SettingsWrite } from "../model/settingsWrite.svelte";
import type { ConfigField } from "./configFields";

interface Props {
  fields: readonly ConfigField[];
  values: ConfigValues;
  write: SettingsWrite;
}

let { fields, values, write }: Props = $props();

const { language, t } = useLocale();
let drafts = $state<Record<string, string>>({});
let refused = $state<string | null>(null);

function save(key: string, value: boolean | number): Promise<boolean> {
  return write.run(key, () => setConfigValue(key, value, language));
}

function savedText(key: string): string {
  return amountValue(values, key)?.toString() ?? "";
}

async function saveAmount(key: string, bounds: AmountBounds) {
  const edit = amountEdit(drafts[key] ?? savedText(key), amountValue(values, key), bounds);
  refused = edit.kind === "refused" ? key : null;
  switch (edit.kind) {
    case "refused":
      return;
    case "unchanged":
      delete drafts[key];
      return;
    case "cleared":
      if (await write.run(key, () => unsetConfigValue(key, language))) {
        delete drafts[key];
      }
      return;
    case "changed":
      if (await save(key, edit.amount)) {
        delete drafts[key];
      }
  }
}

function boundsText(key: MessageKey, bounds: AmountBounds): string {
  return t(key, { min: bounds.min, max: bounds.max });
}
</script>

<Card bare>
  {#each fields as field, index (field.key)}
    <SettingRow
      title={t(field.title)}
      description={t(field.description)}
      divided={index > 0}
      problemId={`config-${field.key}`}
      problem={refused === field.key && field.kind === "amount" ? boundsText("settings.outOfBounds", field.bounds) : undefined}
    >
      {#snippet control()}
        {#if field.kind === "flag"}
          <Switch
            bind:checked={() => flagValue(values, field.key, field.fallback), (checked) => void save(field.key, checked)}
            label={t(field.title)}
            disabled={write.busy !== null}
          />
        {:else}
          <TextField
            bind:value={() => drafts[field.key] ?? savedText(field.key), (typed) => { drafts[field.key] = typed; }}
            label={t(field.title)}
            placeholder={t(field.placeholder)}
            inputmode="decimal"
            width="var(--size-140)"
            invalid={refused === field.key}
            describedby={`config-${field.key}`}
            onblur={() => void saveAmount(field.key, field.bounds)}
          />
          <Text size="sm" tone="di">{t(field.unit)}</Text>
        {/if}
      {/snippet}
    </SettingRow>
  {/each}
</Card>
<Text size="sm" tone="di">{t("settings.nextRestart")}</Text>
