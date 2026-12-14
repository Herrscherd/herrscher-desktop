<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Field, Icon, Select, type SelectGroup, type SelectOption, Stack, Text, User } from "../lib/ui";
import {
  type AgentProfile,
  replyKey,
  replyRules,
  type SwitchState,
  switchKeys,
} from "../model/agentProfile";
import { saveReply } from "../model/agentReply";
import type { ReplyDraft } from "../model/replyDraft.svelte";

interface Props {
  profile: AgentProfile;
  draft: ReplyDraft;
  onsaved: () => void;
}

let { profile, draft, onsaved }: Props = $props();

const { language, t } = useLocale();
let saving = $state(false);
let refusal = $state<string | null>(null);

const current = $derived(draft.valueOr(profile.reply));
const dirty = $derived(current !== profile.reply);
const replyGroups = $derived<SelectGroup[]>([
  {
    label: null,
    options: replyRules.map((rule): SelectOption => ({ value: rule, label: ruleLabel(rule) })),
  },
]);

function ruleLabel(rule: string): string {
  const key = replyKey(rule);
  return key === null ? rule : t(key);
}

function switchLabel(state: SwitchState): string {
  return t(switchKeys[state]);
}

function cancel() {
  draft.set(null);
  refusal = null;
}

async function save() {
  saving = true;
  refusal = null;
  const outcome = await saveReply(profile.name, current, language);
  saving = false;
  if (outcome.ok) {
    draft.set(null);
    onsaved();
    return;
  }
  refusal = "refused" in outcome ? outcome.refused : t(`failure.${outcome.failure.code}`);
}
</script>

{#snippet pending(term: string)}
  <Field variant="row" tall {term}>
    <Text tone="di">{t("agents.profile.pending")}</Text>
  </Field>
{/snippet}

<Stack direction="column" gap={4} paddingCss="16px 20px 0" grow>
  <Card flush>
    {#snippet header()}
      <Stack direction="row" align="center" gap={2}>
        <Text tone="mu"><Icon glyph={User} size={14} /></Text>
        {t("agents.section.identity")}
        <Text size="xs" tone="di">{t("agents.section.identityHint")}</Text>
      </Stack>
    {/snippet}
    {@render pending(t("agents.field.avatar"))}
    <Field variant="row" tall term={t("agents.field.name")}>
      <Text tone="tx">{profile.name}</Text>
    </Field>
    <Field variant="row" tall term={t("agents.field.tags")}>
      <Text tone="tx">{profile.tags.length === 0 ? t("agents.notSet") : profile.tags.join(", ")}</Text>
    </Field>
    <Field variant="row" tall term={t("agents.field.backend")}>
      <Text tone="tx">{profile.backend === "" ? t("agents.notSet") : profile.backend}</Text>
    </Field>
    {@render pending(t("agents.field.description"))}
    {@render pending(t("agents.field.color"))}
    {@render pending(t("agents.field.language"))}
  </Card>
  <Card flush>
    {#snippet header()}
      {t("agents.section.behavior")}
    {/snippet}
    <Field variant="row" tall term={t("agents.field.reply")}>
      <Select
        bind:value={() => current, (next) => draft.set(next)}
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
  </Card>
  <Stack direction="row" align="center" gap={2} paddingCss="0 14px 0 20px">
    <Stack direction="row" grow>
      {#if refusal !== null}
        <Text size="sm" tone="err">{refusal}</Text>
      {:else if dirty}
        <Text size="sm" tone="mu">{t("agents.profile.dirty")}</Text>
      {/if}
    </Stack>
    <Button variant="ghost" size="sm" disabled={!dirty || saving} onclick={cancel}>{t("agents.profile.cancel")}</Button>
    <Button variant="primary" size="sm" disabled={!dirty || saving} onclick={save}>
      {saving ? t("agents.profile.saving") : t("agents.profile.save")}
    </Button>
  </Stack>
</Stack>
