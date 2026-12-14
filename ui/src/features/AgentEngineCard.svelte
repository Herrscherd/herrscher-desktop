<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Field, SectionLabel, Stack, Text, TextField } from "../lib/ui";
import { type EngineField, engineEdit, saveAgentEdits, sessionCostOf } from "../model/agentFields";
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

let values = $state<Record<EngineField, string>>({ model: "", fallbackModel: "", host: "", budget: "" });
let refusal = $state<string | null>(null);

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

async function commit(field: EngineField) {
  const edit = engineEdit(profile, field, values[field]);
  if (edit === null) {
    return;
  }
  refusal = null;
  const outcome = await saveAgentEdits(profile.name, [edit], language);
  if (outcome.ok) {
    onsaved();
    return;
  }
  refusal = "refused" in outcome ? outcome.refused : t(`failure.${outcome.failure.code}`);
}
</script>

<Stack direction="column" gap={1} paddingCss="12px 14px">
  <SectionLabel>{t("agents.engine.title")}</SectionLabel>
  {#each rows as row (row.field)}
    <Field variant="row" tall termWidth="92px" term={t(row.label)}>
      <TextField
        bind:value={values[row.field]}
        label={t(row.label)}
        placeholder={t("agents.notSet")}
        inputmode={row.field === "budget" ? "decimal" : "text"}
        onblur={() => commit(row.field)}
      />
    </Field>
  {/each}
  {#if budgetHint !== null}
    <Text size="xs" tone="di">{budgetHint}</Text>
  {/if}
  {#if fallbackHint !== null}
    <Text size="xs" tone="di">{fallbackHint}</Text>
  {/if}
  {#if refusal !== null}
    <Text size="xs" tone="err">{refusal}</Text>
  {/if}
</Stack>
