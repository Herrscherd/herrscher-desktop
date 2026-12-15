<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Field, Monogram, SectionLabel, Stack, Text, TextField } from "../lib/ui";
import {
  clearsFallbackModel,
  type EngineField,
  engineEdit,
  engineValuesOf,
  refusalMessage,
  saveAgentEdits,
  sessionCostOf,
} from "../model/agentFields";
import type { AgentProfile } from "../model/agentProfile";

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

const monogramFields: readonly EngineField[] = ["model", "fallbackModel"];

let values = $state<Record<EngineField, string>>({ model: "", fallbackModel: "", host: "", budget: "" });
let refusal = $state<string | null>(null);
let fallbackCleared = $state(false);

$effect(() => {
  values = engineValuesOf(profile);
});

const budget = $derived(sessionCostOf(values.budget));
const budgetHint = $derived(
  budget === null || budget === 0 ? null : t("agents.engine.budgetHint", { amount: values.budget.trim() }),
);
const fallbackHint = $derived(
  values.fallbackModel.trim() === "" || values.model.trim() === ""
    ? null
    : t("agents.engine.fallbackHint", { fallback: values.fallbackModel.trim(), model: values.model.trim() }),
);

function initialOf(field: EngineField): string {
  return values[field].trim().slice(0, 1).toLocaleUpperCase();
}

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

<Stack direction="column" gap={0} paddingCss="12px 14px">
  <SectionLabel full>{t("agents.engine.title")}</SectionLabel>
  {#each rows as row (row.field)}
    <Field termWidth="92px" termTone="di" termSize="var(--engine-label-size)" term={t(row.label)}>
      <Stack direction="row" align="center" gapCss="8px" grow>
        {#if monogramFields.includes(row.field) && initialOf(row.field) !== ""}
          <Monogram letter={initialOf(row.field)} size="logo" />
        {/if}
        <TextField
          bind:value={values[row.field]}
          label={t(row.label)}
          placeholder={t("agents.notSet")}
          inputmode={row.field === "budget" ? "decimal" : "text"}
          onblur={() => commit(row.field)}
        />
      </Stack>
    </Field>
  {/each}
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
