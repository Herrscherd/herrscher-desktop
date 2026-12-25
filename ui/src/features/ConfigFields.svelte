<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Card, SettingRow, Switch, Text, TextField } from "../lib/ui";
import {
  type AmountBounds,
  amountValue,
  type ConfigValues,
  flagValue,
  parseBoundedAmount,
  setConfigValue,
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
  const draft = drafts[key];
  if (draft === undefined || draft.trim() === savedText(key)) {
    delete drafts[key];
    refused = null;
    return;
  }
  const amount = parseBoundedAmount(draft, bounds);
  if (amount === null) {
    refused = key;
    return;
  }
  refused = null;
  if (await save(key, amount)) {
    delete drafts[key];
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
            checked={flagValue(values, field.key, field.fallback)}
            label={t(field.title)}
            disabled={write.busy !== null}
            onchange={(checked) => void save(field.key, checked)}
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
