<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  Field,
  Icon,
  Select,
  type SelectGroup,
  type SelectOption,
  Stack,
  Switch,
  Text,
  TextField,
  User,
} from "../lib/ui";
import {
  type AgentValues,
  agentEdits,
  colorChoices,
  saveAgentEdits,
  takenColors as takenColorsOf,
  valueProblems,
  valuesOf,
} from "../model/agentFields";
import { type AgentProfile, replyKey, replyRules, type SwitchState, switchKeys } from "../model/agentProfile";
import type { AgentOption } from "../model/agents";
import type { ProfileDraft } from "../model/profileDraft.svelte";
import ColorSwatches from "./ColorSwatches.svelte";

interface Props {
  profile: AgentProfile;
  others: readonly AgentOption[];
  draft: ProfileDraft;
  onsaved: () => void;
}

let { profile, others, draft, onsaved }: Props = $props();

const { language, t } = useLocale();
let saving = $state(false);
let refusal = $state<string | null>(null);

const saved = $derived(valuesOf(profile));
const current = $derived(draft.valuesOr(saved));
const edits = $derived(agentEdits(profile, current));
const dirty = $derived(edits.length > 0);
const otherAgents = $derived(others.filter((agent) => agent.name !== profile.name));
const problems = $derived(valueProblems(current, otherAgents.map((agent) => agent.name)));
const firstProblem = $derived(problems[0] ?? null);

const takenColors = $derived(takenColorsOf(others, profile.name));

const replyGroups = $derived<SelectGroup[]>([
  {
    label: null,
    options: replyRules.map((rule): SelectOption => ({ value: rule, label: ruleLabel(rule) })),
  },
]);
const languageGroups = $derived<SelectGroup[]>([
  {
    label: null,
    options: [
      { value: "", label: t("agents.language.gateway") },
      { value: "fr", label: t("agents.language.fr") },
      { value: "en", label: t("agents.language.en") },
    ],
  },
]);
const accountFallbackGroups = $derived<SelectGroup[]>([
  {
    label: null,
    options: (Object.keys(switchKeys) as SwitchState[]).map(
      (state): SelectOption => ({ value: state, label: t(switchKeys[state]) }),
    ),
  },
]);

function ruleLabel(rule: string): string {
  const key = replyKey(rule);
  return key === null ? rule : t(key);
}

function switchLabel(state: SwitchState): string {
  return t(switchKeys[state]);
}

function update<Key extends keyof AgentValues>(key: Key, value: AgentValues[Key]) {
  draft.set({ ...current, [key]: value });
}

function cancel() {
  draft.set(null);
  refusal = null;
}

async function save() {
  saving = true;
  refusal = null;
  const outcome = await saveAgentEdits(profile.name, edits, language);
  saving = false;
  if (outcome.ok) {
    draft.set(null);
    onsaved();
    return;
  }
  refusal = "refused" in outcome ? outcome.refused : t(`failure.${outcome.failure.code}`);
}
</script>

<Stack direction="column" gapCss="14px" paddingCss="16px 20px 0" grow>
  <Card flush>
    {#snippet header()}
      <Stack direction="row" align="center" gap={2}>
        <Text tone="mu"><Icon glyph={User} size={14} /></Text>
        {t("agents.section.identity")}
        <Text size="xs" tone="di">{t("agents.section.identityHint")}</Text>
      </Stack>
    {/snippet}
    <Field variant="row" tall term={t("agents.field.name")}>
      <TextField
        bind:value={() => current.name, (next) => update("name", next)}
        label={t("agents.field.name")}
        placeholder={t("agents.create.namePlaceholder")}
      />
    </Field>
    <Field variant="row" tall term={t("agents.field.avatar")}>
      <TextField
        bind:value={() => current.avatar, (next) => update("avatar", next)}
        width="92px"
        label={t("agents.field.avatar")}
        placeholder={t("agents.notSet")}
      />
    </Field>
    <Field variant="row" tall term={t("agents.field.description")}>
      <TextField
        bind:value={() => current.description, (next) => update("description", next)}
        label={t("agents.field.description")}
        placeholder={t("agents.notSet")}
      />
    </Field>
    <Field variant="row" tall term={t("agents.field.color")}>
      <Stack direction="row" align="center" gap={2}>
        <ColorSwatches
          taken={takenColors}
          choices={colorChoices(takenColors)}
          value={current.color}
          disabled={saving}
          onpick={(color) => update("color", color)}
        />
        <TextField
          bind:value={() => current.color, (next) => update("color", next)}
          width="92px"
          label={t("agents.field.color")}
          placeholder={t("agents.notSet")}
        />
      </Stack>
    </Field>
    <Field variant="row" tall term={t("agents.field.language")}>
      <Select
        framed
        width="200px"
        bind:value={() => current.language, (next) => update("language", next)}
        label={t("agents.field.language")}
        groups={languageGroups}
        disabled={saving}
      />
    </Field>
    <Field variant="row" tall term={t("agents.field.tags")}>
      <TextField
        bind:value={() => current.tags, (next) => update("tags", next)}
        label={t("agents.field.tags")}
        placeholder={t("agents.notSet")}
      />
    </Field>
    <Field variant="row" tall term={t("agents.field.backend")}>
      <Text tone="tx">{profile.backend === "" ? t("agents.notSet") : profile.backend}</Text>
    </Field>
  </Card>
  <Card flush>
    {#snippet header()}
      {t("agents.section.behavior")}
    {/snippet}
    <Field variant="row" tall term={t("agents.field.reply")}>
      <Select
        framed
        width="200px"
        bind:value={() => current.reply, (next) => update("reply", next)}
        label={t("agents.field.reply")}
        groups={replyGroups}
        disabled={saving}
      />
    </Field>
    <Field variant="row" tall term={t("agents.field.model")}>
      <TextField
        bind:value={() => current.model, (next) => update("model", next)}
        label={t("agents.field.model")}
        placeholder={t("agents.notSet")}
      />
    </Field>
    <Field variant="row" tall term={t("agents.field.host")}>
      <TextField
        bind:value={() => current.host, (next) => update("host", next)}
        label={t("agents.field.host")}
        placeholder={t("agents.notSet")}
      />
    </Field>
    <Field variant="row" tall term={t("agents.field.account")}>
      <TextField
        bind:value={() => current.account, (next) => update("account", next)}
        label={t("agents.field.account")}
        placeholder={t("agents.notSet")}
      />
    </Field>
    <Field variant="row" tall term={t("agents.field.accountFallback")}>
      <Select
        framed
        width="200px"
        bind:value={() => current.accountFallback, (next) => update("accountFallback", next as SwitchState)}
        label={t("agents.field.accountFallback")}
        groups={accountFallbackGroups}
        disabled={saving}
      />
    </Field>
    <Field variant="row" tall term={t("agents.field.fallbackModel")}>
      <TextField
        bind:value={() => current.fallbackModel, (next) => update("fallbackModel", next)}
        label={t("agents.field.fallbackModel")}
        placeholder={t("agents.notSet")}
      />
    </Field>
    <Field variant="row" tall term={t("agents.field.budget")}>
      <TextField
        bind:value={() => current.sessionCost, (next) => update("sessionCost", next)}
        width="92px"
        inputmode="decimal"
        label={t("agents.field.budget")}
        placeholder={t("agents.notSet")}
      />
    </Field>
    <Field variant="row" tall term={t("agents.field.default")}>
      <Switch
        checked={current.isDefault}
        label={t("agents.field.default")}
        disabled={saving}
        onchange={(next) => update("isDefault", next)}
      />
    </Field>
    <Field variant="row" tall term={t("agents.field.contextDelta")}>
      <Text tone="tx">{switchLabel(profile.contextDelta)}</Text>
    </Field>
    <Field variant="row" tall term={t("agents.field.stablePrefix")}>
      <Text tone="tx">{switchLabel(profile.stablePrefix)}</Text>
    </Field>
  </Card>
  <Stack direction="row" align="center" gap={2} height={44} paddingCss="0 14px 0 20px">
    <Stack direction="row" grow>
      {#if refusal !== null}
        <Text size="sm" tone="err">{refusal}</Text>
      {:else if firstProblem !== null}
        <Text size="sm" tone="err">{t(firstProblem)}</Text>
      {:else if dirty}
        <Text size="sm" tone="mu">{t("agents.profile.dirty")}</Text>
      {/if}
    </Stack>
    <Button variant="ghost" size="sm" disabled={!dirty || saving} onclick={cancel}>{t("agents.profile.cancel")}</Button>
    <Button variant="primary" size="sm" disabled={!dirty || saving || firstProblem !== null} onclick={save}>
      {saving ? t("agents.profile.saving") : t("agents.profile.save")}
    </Button>
  </Stack>
</Stack>

