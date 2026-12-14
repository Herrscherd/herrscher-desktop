<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { BrandMark, Field, SectionLabel, Stack, Text, TextField } from "../lib/ui";
import { clearsFallbackModel, type EngineField, engineEdit, saveAgentEdits, sessionCostOf } from "../model/agentFields";
import type { AgentProfile } from "../model/agentProfile";
import { engineBrand } from "../model/engineBrand";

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
  values = {
    model: profile.model,
    fallbackModel: profile.fallbackModel,
    host: profile.host,
    budget: profile.sessionCostBudget === 0 ? "" : String(profile.sessionCostBudget),
  };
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

function brandOf(field: EngineField) {
  return field === "model" || field === "fallbackModel" ? engineBrand(values[field]) : null;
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
  refusal = "refused" in outcome ? outcome.refused : t(`failure.${outcome.failure.code}`);
}
</script>

<Stack direction="column" gap={0} paddingCss="12px 14px">
  <SectionLabel full>{t("agents.engine.title")}</SectionLabel>
  {#each rows as row (row.field)}
    <Field termWidth="92px" termTone="di" termSize="var(--engine-label-size)" term={t(row.label)}>
      <Stack direction="row" align="center" gapCss="8px" grow>
        {#if brandOf(row.field) !== null}
          <BrandMark mark={brandOf(row.field) ?? "claude"} size={14} decorative />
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
