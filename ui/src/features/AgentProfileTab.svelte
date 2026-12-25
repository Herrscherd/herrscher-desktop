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
  agentHue,
  colorChoices,
  refusalMessage,
  saveAgentEdits,
  takenColors as takenColorsOf,
  valueProblems,
  valuesOf,
} from "../model/agentFields";
import {
  type AgentProfile,
  replyLabel,
  replyRules,
} from "../model/agentProfile";
import { type AgentOption, agentGlyph } from "../model/agents";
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
const glyph = $derived(agentGlyph(current.name, current.avatar));
const hue = $derived(agentHue(current.color));
const renderSizes = $derived([
  { px: 64, label: t("agents.avatar.sizeCard") },
  { px: 32, label: t("agents.avatar.sizeThread") },
  { px: 20, label: t("agents.avatar.sizeBar") },
  { px: 16, label: t("agents.avatar.sizeTab") },
]);

const replyGroups = $derived<SelectGroup[]>([
  {
    label: null,
    options: replyRules.map((rule): SelectOption => ({ value: rule, label: replyLabel(rule, t) })),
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
  refusal = refusalMessage(outcome, t);
}
</script>

<Stack direction="column" grow>
  <Stack direction="column" gapCss="var(--space-14)" paddingCss="var(--space-16) var(--space-20)" grow scrollY>
    <Card bare>
      {#snippet header()}
        {t("agents.field.avatar")}
      {/snippet}
      <Stack direction="row" gapCss="var(--space-18)" paddingCss="var(--space-14)" align="start">
        <AvatarGlyph {glyph} {hue} />
        <Stack direction="column" gapCss="var(--space-10)" grow>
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
      <Stack direction="row" align="center" gapCss="var(--space-18)" paddingCss="var(--space-10) var(--space-14)" wrap>
        {#each renderSizes as size (size.px)}
          <Stack direction="row" align="center" gapCss="var(--space-8)">
            <AvatarGlyph {glyph} {hue} px={size.px} />
            <Text size="xs" tone="di">{size.label}</Text>
          </Stack>
        {/each}
      </Stack>
    </Card>
    <Card bare>
      {#snippet header()}
        <Stack direction="row" align="center" justify="between" gap={2} grow>
          <Stack direction="row" align="center" gap={2}>
            <Text tone="mu"><Icon glyph={User} size={14} /></Text>
            {t("agents.section.identity")}
          </Stack>
          <Text size="caption" weight={400} lineHeight="var(--lh-16-675)" tone="di">{t("agents.section.identityHint")}</Text>
        </Stack>
      {/snippet}
      <Stack direction="column" paddingCss="var(--space-4) var(--space-14)">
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
              choices={colorChoices(takenColors, current.color)}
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
      </Stack>
    </Card>
    <Card bare>
      {#snippet header()}
        {t("agents.section.behavior")}
      {/snippet}
      <Stack direction="column" paddingCss="var(--space-4) var(--space-14)">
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
      </Stack>
    </Card>
  </Stack>
  <Separator />
  <Stack direction="row" align="center" gap={2} height="var(--size-44)" paddingCss="0 var(--space-14) 0 var(--space-20)" fid="agent-profile-save">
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
