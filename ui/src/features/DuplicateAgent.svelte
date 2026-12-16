<script lang="ts">
import { type CommandOutcome, type Failure, runCommand } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Dialog,
  Field,
  Icon,
  Kbd,
  Notice,
  Separator,
  SquareTerminal,
  Stack,
  Text,
  TextField,
} from "../lib/ui";
import { duplicateAgentPlan } from "../model/agentCreation";
import { agentNameProblem, slugAgentName } from "../model/agentName";
import type { AgentProfile } from "../model/agentProfile";
import { detailOrNoDetail, failureDetail, failureLead } from "../model/failure";
import { shellQuote } from "../model/shellQuote";

interface Props {
  profile: AgentProfile;
  taken: readonly string[];
  onclose: (created: string | null) => void;
}

let { profile, taken, onclose }: Props = $props();

const { language, t } = useLocale();
let name = $state("");
let creating = $state(false);
let createFailure = $state<Failure | null>(null);
let refusal = $state<string | null>(null);
let createdName = $state<string | null>(null);

const slug = $derived(slugAgentName(name));
const problem = $derived(agentNameProblem(name, taken));
const ready = $derived(problem === null && !creating && createdName === null);
const plan = $derived(duplicateAgentPlan(profile, slug));
const command = $derived(
  [plan.create, ...plan.followUps].map((argv) => `herrscher ${argv.map(shellQuote).join(" ")}`).join(" && "),
);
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
const notice = $derived(createFailure);

function failureOf(outcome: CommandOutcome): Failure | null {
  if (!outcome.ok) {
    return outcome.failure;
  }
  if (outcome.reply.kind === "refused") {
    return { code: "command_refused", detail: outcome.reply.reason };
  }
  return null;
}

function close() {
  onclose(createdName);
}

async function create() {
  if (!ready) {
    return;
  }
  const created = slug;
  creating = true;
  createFailure = null;
  refusal = null;
  const outcome = await runCommand(plan.create, language);
  if (!outcome.ok) {
    creating = false;
    createFailure = outcome.failure;
    return;
  }
  if (outcome.reply.kind === "refused") {
    creating = false;
    refusal = detailOrNoDetail(outcome.reply.reason, t);
    return;
  }
  createdName = created;
  for (const argv of plan.followUps) {
    const failure = failureOf(await runCommand(argv, language));
    if (failure !== null) {
      creating = false;
      createFailure = failure;
      return;
    }
  }
  creating = false;
  onclose(created);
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
  {#if refusal !== null}
    <Notice lead={t("agents.duplicate.notCreated")} detail={refusal} />
  {/if}
  {#if notice !== null}
    <Notice
      lead={createdName === null ? failureLead(notice, t) : t("agents.duplicate.replyNotCopied")}
      detail={failureDetail(notice, t)}
    />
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
