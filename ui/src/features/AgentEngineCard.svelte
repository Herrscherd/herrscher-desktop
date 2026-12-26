<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Field, SectionLabel, Stack, Text, TextField } from "../lib/ui";
import {
  type AgentValues,
  clearsFallbackModel,
  type EngineValue,
  engineVendorOf,
} from "../model/agentFields";
import type { AgentProfile } from "../model/agentProfile";
import { formatDollars, parseCapInput } from "../model/format";
import BrandMark from "./BrandMark.svelte";

interface Props {
  profile: AgentProfile;
  values: AgentValues;
  onchange: (changes: Partial<AgentValues>) => void;
}

let { profile, values, onchange }: Props = $props();

const { t } = useLocale();

const rows: readonly { field: EngineValue; label: MessageKey }[] = [
  { field: "model", label: "agents.engine.provider" },
  { field: "fallbackModel", label: "agents.engine.fallback" },
  { field: "host", label: "agents.field.host" },
  { field: "sessionCost", label: "agents.field.budget" },
];

const budget = $derived(parseCapInput(values.sessionCost));
const budgetHint = $derived(
  budget === null || budget === 0 ? null : t("agents.engine.budgetHint", { amount: formatDollars(budget) }),
);
const fallbackHint = $derived(
  values.fallbackModel.trim() === "" || values.model.trim() === ""
    ? null
    : t("agents.engine.fallbackHint", { fallback: values.fallbackModel.trim(), model: values.model.trim() }),
);
const clearsFallback = $derived(
  profile.fallbackModel !== "" &&
    values.fallbackModel !== profile.fallbackModel &&
    clearsFallbackModel(values.fallbackModel),
);
</script>

<Stack direction="column" gap={2} paddingCss="var(--space-12) var(--space-14)">
  <SectionLabel full>{t("agents.engine.title")}</SectionLabel>
  {#each rows as row (row.field)}
    <Field termWidth="118px" termTone="di" termSize="var(--engine-label-size)" term={t(row.label)}>
      <Stack direction="row" align="center" gapCss="var(--space-8)" grow>
        <BrandMark name={engineVendorOf(profile, row.field)} size="logo" />
        <TextField
          bind:value={() => values[row.field], (next) => onchange({ [row.field]: next })}
          label={t(row.label)}
          placeholder={t("agents.notSet")}
          inputmode={row.field === "sessionCost" ? "decimal" : "text"}
          invalid={row.field === "sessionCost" && budget === null}
          describedby={row.field === "sessionCost" && budget === null ? "agent-budget-problem" : undefined}
        />
      </Stack>
    </Field>
  {/each}
  {#if budget === null}
    <Text size="xs" tone="err" id="agent-budget-problem" role="alert">{t("agents.problem.budget")}</Text>
  {/if}
  {#if budgetHint !== null}
    <Text size="xs" tone="di">{budgetHint}</Text>
  {/if}
  {#if clearsFallback}
    <Text size="xs" tone="mu">{t("agents.engine.fallbackCleared")}</Text>
  {:else if fallbackHint !== null}
    <Text size="xs" tone="di">{fallbackHint}</Text>
  {/if}
</Stack>
