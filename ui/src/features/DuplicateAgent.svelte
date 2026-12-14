<script lang="ts">
import { type Failure, runCommand } from "../daemon";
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
import { agentNameProblem, duplicateAgentArgv, slugAgentName } from "../model/agentCreation";
import type { AgentProfile } from "../model/agentProfile";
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

const slug = $derived(slugAgentName(name));
const problem = $derived(agentNameProblem(name, taken));
const ready = $derived(problem === null && !creating);
const command = $derived(`herrscher ${duplicateAgentArgv(profile, slug).map(shellQuote).join(" ")}`);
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

async function create() {
  if (!ready) {
    return;
  }
  const created = slug;
  creating = true;
  createFailure = null;
  refusal = null;
  const outcome = await runCommand(duplicateAgentArgv(profile, created), language);
  creating = false;
  if (!outcome.ok) {
    createFailure = outcome.failure;
  } else if (outcome.reply.kind === "refused") {
    refusal = outcome.reply.reason;
  } else {
    onclose(created);
  }
}
</script>

<Dialog compact title={t("agents.duplicate.title")} closeLabel={t("agents.create.close")} onclose={() => onclose(null)}>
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
    </Stack>
  </Field>
  <Separator />
  {#if refusal !== null}
    <Notice lead={t("agents.duplicate.notCreated")} detail={refusal} />
  {/if}
  {#if notice !== null}
    <Notice
      lead={t(`failure.${notice.code}`)}
      detail={notice.detail === "" ? t("daemon.noDetail") : notice.detail}
    />
  {/if}
  {#snippet footer()}
    <Icon glyph={SquareTerminal} size={13} tone="di" />
    <Text size="xs" tone="di" mono truncate width="100%" minWidth="0">{command}</Text>
    {#if creating}
      <Text size="xs" tone="di">{t("agents.create.creating")}</Text>
    {/if}
    <Button variant="ghost" size="sm" onclick={() => onclose(null)}>{t("agents.create.cancel")}</Button>
    <Button variant="primary" size="sm" disabled={!ready} onclick={() => void create()}>
      {t("agents.duplicate.submit")}
    </Button>
  {/snippet}
</Dialog>
