<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Card, Chip, Select, type SelectOption, SettingRow, Stack, Text, TextArea, TextField } from "../lib/ui";
import { type AgentEdit, type BotDrafts, botDraftsOf, engineEdit, followBotDrafts, personaToSave, refusalMessage, saveAgentEdits } from "../model/agentFields";
import { type AgentProfile, replyLabel, replyRules } from "../model/agentProfile";
import { saveSoul } from "../model/agentSoul";
import type { AgentWrite } from "../model/agentWrite";
import { linkedGateways } from "../model/bots";
import { parseCapInput } from "../model/format";
import type { ModelOption } from "../model/models";
import SettingsSection from "./SettingsSection.svelte";

interface Props {
  profile: AgentProfile;
  models: readonly ModelOption[];
  onsaved: () => void;
}

let { profile, models, onsaved }: Props = $props();

const { language, t } = useLocale();
let drafts = $state<BotDrafts>(untrack(() => botDraftsOf(profile)));
let refusal = $state<string | null>(null);

let followed = untrack(() => profile);

$effect(() => {
  const next = profile;
  untrack(() => {
    drafts = followBotDrafts(drafts, followed, next);
    followed = next;
  });
});

const knownModels = $derived<SelectOption[]>(models.map((model) => ({ value: model.id, label: model.label })));
const modelOptions = $derived<SelectOption[]>(
  knownModels.some((option) => option.value === profile.model)
    ? knownModels
    : [{ value: profile.model, label: profile.model === "" ? t("bots.detail.empty") : profile.model }, ...knownModels],
);
const replyOptions = $derived<SelectOption[]>(
  replyRules.map((rule) => ({ value: rule, label: replyLabel(rule, t) })),
);

const budgetProblem = $derived(parseCapInput(drafts.budget) === null ? t("agents.problem.budget") : undefined);

function settle(outcome: AgentWrite) {
  if (outcome.ok) {
    onsaved();
    return;
  }
  refusal = refusalMessage(outcome, t);
}

async function commit(edit: AgentEdit | null) {
  if (edit === null) {
    return;
  }
  refusal = null;
  settle(await saveAgentEdits(profile.name, [edit], language));
}

async function commitPersona() {
  const persona = personaToSave(profile, drafts.persona);
  if (persona === null) {
    return;
  }
  refusal = null;
  settle(await saveSoul(profile.name, persona, language));
}
</script>

{#snippet modelControl()}
  <Stack direction="row" align="center" gapCss="var(--space-8)">
    <Select
      framed
      width="180px"
      label={t("bots.detail.model")}
      groups={[{ label: null, options: modelOptions }]}
      bind:value={() => profile.model, (next) => void commit(engineEdit(profile, "model", next))}
    />
    <TextField bind:value={drafts.account} width="120px" label={t("agents.field.account")} placeholder={t("agents.notSet")} onblur={() => commit(engineEdit(profile, "account", drafts.account))} />
  </Stack>
{/snippet}

{#snippet replyControl()}
  <Select
    framed
    fid="bot-reply"
    width="200px"
    label={t("bots.detail.reply")}
    groups={[{ label: null, options: replyOptions }]}
    bind:value={() => profile.reply, (next) => void commit(next === profile.reply ? null : { kind: "reply", rule: next })}
  />
{/snippet}

{#snippet gatewaysControl()}
  <Stack direction="row" gap={1} wrap>
    {#each linkedGateways(profile) as gateway (gateway)}
      <Chip>{gateway}</Chip>
    {/each}
  </Stack>
{/snippet}

{#snippet budgetControl()}
  <TextField
    bind:value={drafts.budget}
    width="120px"
    inputmode="decimal"
    label={t("bots.detail.budget")}
    placeholder={t("bots.detail.budgetNone")}
    invalid={budgetProblem !== undefined}
    describedby={budgetProblem === undefined ? undefined : "bot-budget-problem"}
    onblur={() => commit(engineEdit(profile, "budget", drafts.budget))}
  />
{/snippet}

<SettingsSection title={t("bots.detail.label", { name: profile.name })}>
<Card label={t("bots.detail.label", { name: profile.name })} bare>
  <SettingRow title={t("bots.detail.persona")} description={t("bots.detail.personaHint")} />
  <Stack paddingCss="0 var(--space-14) var(--space-12)">
    <TextArea framed fid="bot-persona" bind:value={drafts.persona} label={t("bots.detail.persona")} placeholder={t("agents.notSet")} onblur={commitPersona} />
  </Stack>
  <SettingRow title={t("bots.detail.model")} description={t("bots.detail.modelHint")} control={modelControl} divided />
  <SettingRow title={t("bots.detail.reply")} description={t("bots.detail.replyHint")} control={replyControl} divided />
  <SettingRow title={t("bots.detail.gateways")} description={t("bots.detail.gatewaysHint")} control={gatewaysControl} divided />
  <SettingRow title={t("bots.detail.budget")} description={t("bots.detail.budgetHint")} problem={budgetProblem} problemId="bot-budget-problem" control={budgetControl} divided />
  {#if refusal !== null}
    <Stack direction="row" paddingCss="0 var(--space-14) var(--space-10)">
      <Text size="xs" tone="err">{refusal}</Text>
    </Stack>
  {/if}
</Card>
</SettingsSection>
