<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Button,
  Dialog,
  Field,
  Icon,
  Kbd,
  Separator,
  SquareTerminal,
  Stack,
  Text,
  TextField,
} from "../lib/ui";
import { duplicateAgentPlan, type PlanOutcome, planLine, runAgentPlan } from "../model/agentCreation";
import { agentNameProblem, slugAgentName } from "../model/agentName";
import type { AgentProfile } from "../model/agentProfile";
import PlanFailures from "./PlanFailures.svelte";

interface Props {
  profile: AgentProfile;
  taken: readonly string[];
  onclose: (created: string | null) => void;
}

let { profile, taken, onclose }: Props = $props();

const { language, t } = useLocale();
let name = $state("");
let creating = $state(false);
let outcome = $state.raw<PlanOutcome | null>(null);

const slug = $derived(slugAgentName(name));
const problem = $derived(agentNameProblem(name, taken));
const created = $derived(outcome?.created === true);
const ready = $derived(problem === null && !creating && !created);
const plan = $derived(duplicateAgentPlan(profile, slug));
const command = $derived(planLine(plan, false));
const problemText = $derived(
  problem === "invalid"
    ? t("agents.create.nameInvalid")
    : problem === "taken"
      ? t("agents.create.nameTaken")
      : null,
);
const nameNote = $derived(
  problemText !== null
    ? { text: problemText, tone: "err" as const }
    : slug !== "" && slug !== name.trim()
      ? { text: t("agents.create.nameSaved", { name: slug }), tone: "di" as const }
      : null,
);
const nameNoteId = "agent-duplicate-name-note";

function close() {
  onclose(created ? slug : null);
}

async function create() {
  if (!ready) {
    return;
  }
  creating = true;
  outcome = null;
  const settled = await runAgentPlan(plan, language);
  outcome = settled;
  creating = false;
  if (settled.created && settled.failures.length === 0) {
    close();
  }
}
</script>

<Dialog compact title={t("agents.duplicate.title")} closeLabel={t("agents.create.close")} onclose={close}>
  {#snippet hints()}
    <Kbd>{t("keys.escape")}</Kbd>
  {/snippet}
  <Field variant="form" term={t("agents.duplicate.name")}>
    <Stack direction="column" gap={1}>
      <TextField
        bind:value={name}
        width="200px"
        inset="9px"
        label={t("agents.duplicate.name")}
        placeholder={t("agents.duplicate.namePlaceholder")}
        describedby={nameNote === null ? undefined : nameNoteId}
        focusOnMount
      />
      {#if nameNote !== null}
        <Text id={nameNoteId} size="xs" tone={nameNote.tone}>{nameNote.text}</Text>
      {/if}
      <Text size="xs" tone="di">{t("agents.duplicate.note", { name: profile.name })}</Text>
      <Text size="xs" tone="di">{t("agents.duplicate.switchesNotCopied")}</Text>
    </Stack>
  </Field>
  <Separator />
  {#if outcome !== null}
    <PlanFailures {outcome} notCreated={t("agents.duplicate.notCreated")} partial={t("agents.duplicate.replyNotCopied")} />
  {/if}
  {#snippet footer()}
    <Icon glyph={SquareTerminal} size={13} tone="di" />
    <Text size="xs" tone="di" mono truncate width="100%" minWidth="0">{command}</Text>
    {#if creating}
      <Text size="xs" tone="di">{t("agents.create.creating")}</Text>
    {/if}
    <Button variant="ghost" size="sm" onclick={close}>{t("agents.create.cancel")}</Button>
    <Button variant="primary" size="sm" disabled={!ready} onclick={() => void create()}>
      {t("agents.duplicate.submit")}
    </Button>
  {/snippet}
</Dialog>
