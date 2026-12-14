<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  AvatarGlyph,
  Button,
  Card,
  Field,
  Icon,
  Select,
  type SelectGroup,
  type SelectOption,
  Separator,
  Stack,
  Text,
  TextField,
  User,
} from "../lib/ui";
import {
  type AgentEdit,
  type AgentField,
  type AgentValues,
  agentEdits,
  colorChoices,
  saveAgentEdits,
  takenColors as takenColorsOf,
  valueProblems,
  valuesOf,
} from "../model/agentFields";
import {
  type AgentProfile,
  replyKey,
  replyRules,
  type SwitchState,
  switchKeys,
} from "../model/agentProfile";
import { type AgentOption, agentInitial } from "../model/agents";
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

const fieldLabel: Record<AgentField, MessageKey> = {
  avatar: "agents.field.avatar",
  description: "agents.field.description",
  color: "agents.field.color",
  language: "agents.field.language",
  tags: "agents.field.tags",
  model: "agents.field.model",
  host: "agents.field.host",
  account: "agents.field.account",
  accountFallback: "agents.field.accountFallback",
  fallbackModel: "agents.field.fallbackModel",
};

const saved = $derived(valuesOf(profile));
const current = $derived(draft.valuesOr(saved));
const edits = $derived(agentEdits(profile, current));
const dirty = $derived(edits.length > 0);
const otherAgents = $derived(others.filter((agent) => agent.name !== profile.name));
const problems = $derived(valueProblems(current, otherAgents.map((agent) => agent.name)));
const firstProblem = $derived(problems[0] ?? null);

const takenColors = $derived(takenColorsOf(others, profile.name));
const glyph = $derived(current.avatar.trim() === "" ? agentInitial(current.name) : current.avatar.trim());
const renderSizes = $derived([
  { px: 64, label: t("agents.avatar.sizeCard") },
  { px: 32, label: t("agents.avatar.sizeThread") },
  { px: 20, label: t("agents.avatar.sizeBar") },
  { px: 16, label: t("agents.avatar.sizeTab") },
]);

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

const changeSummary = $derived(
  t(edits.length === 1 ? "agents.profile.changes.one" : "agents.profile.changes.many", {
    count: edits.length,
    fields: edits.map(editLabel).join(", "),
  }),
);

function editLabel(edit: AgentEdit): string {
  if (edit.kind === "field") {
    return t(fieldLabel[edit.field]);
  }
  if (edit.kind === "rename") {
    return t("agents.field.name");
  }
  return t("agents.field.reply");
}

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
        {t("agents.field.avatar")}
      {/snippet}
      <Stack direction="row" gapCss="18px" paddingCss="14px" align="start">
        <AvatarGlyph glyph={glyph} />
        <Stack direction="column" gapCss="10px" grow>
          <Field variant="row" tall term={t("agents.field.avatar")}>
            <TextField
              bind:value={() => current.avatar, (next) => update("avatar", next)}
              label={t("agents.field.avatar")}
              placeholder={t("agents.notSet")}
            />
          </Field>
        </Stack>
      </Stack>
      <Separator />
      <Stack direction="row" align="center" gapCss="18px" paddingCss="10px 14px" wrap>
        {#each renderSizes as size (size.px)}
          <Stack direction="row" align="center" gapCss="8px">
            <AvatarGlyph glyph={glyph} px={size.px} />
            <Text size="xs" tone="di">{size.label}</Text>
          </Stack>
        {/each}
      </Stack>
    </Card>
    <Card flush>
      {#snippet header()}
        <Stack direction="row" align="center" justify="between" gap={2} grow>
          <Stack direction="row" align="center" gap={2}>
            <Text tone="mu"><Icon glyph={User} size={14} /></Text>
            {t("agents.section.identity")}
          </Stack>
          <Text size="caption" weight={400} lineHeight="16.675px" tone="di">{t("agents.section.identityHint")}</Text>
        </Stack>
      {/snippet}
      <Stack direction="column" paddingCss="0 14px">
        <Field variant="row" tall term={t("agents.field.name")}>
          <TextField
            bind:value={() => current.name, (next) => update("name", next)}
            width="200px"
            airy
            inset="9px"
            label={t("agents.field.name")}
            placeholder={t("agents.create.namePlaceholder")}
          />
        </Field>
        <Field variant="row" tall term={t("agents.field.description")}>
          <TextField
            bind:value={() => current.description, (next) => update("description", next)}
            width="504px"
            airy
            inset="9px"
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
          <Text tone="tx">{profile.tags.length === 0 ? t("agents.notSet") : profile.tags.join(", ")}</Text>
        </Field>
        <Field variant="row" tall term={t("agents.field.backend")}>
          <Text tone="tx">{profile.backend === "" ? t("agents.notSet") : profile.backend}</Text>
        </Field>
      </Stack>
    </Card>
    <Card flush>
      {#snippet header()}
        {t("agents.section.behavior")}
      {/snippet}
      <Stack direction="column" paddingCss="4px 14px">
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
        <Field variant="row" tall term={t("agents.field.contextDelta")}>
          <Text tone="tx">{switchLabel(profile.contextDelta)}</Text>
        </Field>
        <Field variant="row" tall term={t("agents.field.stablePrefix")}>
          <Text tone="tx">{switchLabel(profile.stablePrefix)}</Text>
        </Field>
      </Stack>
    </Card>
    <Stack direction="row" align="center" gap={2} height={44} paddingCss="0 14px 0 20px">
      <Stack direction="row" grow>
        {#if refusal !== null}
          <Text size="sm" tone="err">{refusal}</Text>
        {:else if firstProblem !== null}
          <Text size="sm" tone="err">{t(firstProblem)}</Text>
        {:else if dirty}
          <Text size="sm" tone="mu">{changeSummary}</Text>
        {/if}
      </Stack>
      <Button variant="ghost" size="sm" loose disabled={!dirty || saving} onclick={cancel}>{t("agents.profile.cancel")}</Button>
      <Button variant="primary" size="sm" loose disabled={!dirty || saving || firstProblem !== null} onclick={save}>
        {saving ? t("agents.profile.saving") : t("agents.profile.save")}
      </Button>
    </Stack>
  </Stack>
