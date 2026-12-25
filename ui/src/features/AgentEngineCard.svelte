<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Field, SectionLabel, Stack, Text, TextField } from "../lib/ui";
import {
  clearsFallbackModel,
  type EngineField,
  engineEdit,
  engineValuesOf,
  engineVendorOf,
  refusalMessage,
  saveAgentEdits,
} from "../model/agentFields";
import type { AgentProfile } from "../model/agentProfile";
import { formatDollars, parseCapInput } from "../model/format";
import BrandMark from "./BrandMark.svelte";

interface Props {
  profile: AgentProfile;
  onsaved: () => void;
}

let { profile, onsaved }: Props = $props();

const { language, t } = useLocale();

const rows: readonly { field: EngineField; label: MessageKey }[] = [
  { field: "model", label: "agents.engine.provider" },
  { field: "fallbackModel", label: "agents.engine.fallback" },
  { field: "host", label: "agents.field.host" },
  { field: "budget", label: "agents.field.budget" },
];

let values = $state<Record<EngineField, string>>({ model: "", fallbackModel: "", host: "", budget: "" });
let refusal = $state<string | null>(null);
let fallbackCleared = $state(false);

$effect(() => {
  values = engineValuesOf(profile);
});

const budget = $derived(parseCapInput(values.budget));
const budgetHint = $derived(
  budget === null || budget === 0 ? null : t("agents.engine.budgetHint", { amount: formatDollars(language, budget) }),
);
const fallbackHint = $derived(
  values.fallbackModel.trim() === "" || values.model.trim() === ""
    ? null
    : t("agents.engine.fallbackHint", { fallback: values.fallbackModel.trim(), model: values.model.trim() }),
);

async function commit(field: EngineField) {
  const edit = engineEdit(profile, field, values[field]);
  if (edit === null) {
    return;
  }
  refusal = null;
  fallbackCleared = false;
  const clearsFallback = field === "fallbackModel" && clearsFallbackModel(values[field]) && profile.fallbackModel !== "";
  const outcome = await saveAgentEdits(profile.name, [edit], language);
  if (outcome.ok) {
    fallbackCleared = clearsFallback;
    onsaved();
    return;
  }
  refusal = refusalMessage(outcome, t);
}
</script>

<Stack direction="column" gap={2} paddingCss="var(--space-12) var(--space-14)">
  <SectionLabel full>{t("agents.engine.title")}</SectionLabel>
  {#each rows as row (row.field)}
    <Field termWidth="118px" termTone="di" termSize="var(--engine-label-size)" term={t(row.label)}>
      <Stack direction="row" align="center" gapCss="var(--space-8)" grow>
        <BrandMark name={engineVendorOf(profile, row.field)} size="logo" />
        <TextField
          bind:value={values[row.field]}
          label={t(row.label)}
          placeholder={t("agents.notSet")}
          inputmode={row.field === "budget" ? "decimal" : "text"}
          invalid={row.field === "budget" && budget === null}
          describedby={row.field === "budget" && budget === null ? "agent-budget-problem" : undefined}
          onblur={() => commit(row.field)}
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
  {#if fallbackHint !== null}
    <Text size="xs" tone="di">{fallbackHint}</Text>
  {/if}
  {#if fallbackCleared}
    <Text size="xs" tone="mu">{t("agents.engine.fallbackCleared")}</Text>
  {/if}
  {#if refusal !== null}
    <Text size="xs" tone="err">{refusal}</Text>
  {/if}
</Stack>
