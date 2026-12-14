<script lang="ts">
import { onMount } from "svelte";
import { type Failure, runCommand } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Dialog,
  Field,
  Icon,
  Kbd,
  Notice,
  Select,
  type SelectGroup,
  Separator,
  SquareTerminal,
  Text,
  TextArea,
  TextField,
} from "../lib/ui";
import {
  type AgentDraft,
  agentBackends,
  agentCreateArgv,
  agentNameProblem,
  canCreateAgent,
  slugAgentName,
} from "../model/agentCreation";
import type { AgentOption } from "../model/agents";
import { loadHosts } from "../model/creation";
import { shellQuote } from "../model/shellQuote";

interface Props {
  agents: AgentOption[];
  onclose: (created: string | null) => void;
}

let { agents, onclose }: Props = $props();

const { language, t } = useLocale();
let name = $state("");
let soul = $state("");
let backend = $state("");
let host = $state("");
let hosts = $state<string[]>([]);
let listingFailure = $state<Failure | null>(null);
let creating = $state(false);
let createFailure = $state<Failure | null>(null);
let refusal = $state<string | null>(null);

const taken = $derived(agents.map((agent) => agent.name));
const draft = $derived<AgentDraft>({ name, soul, backend, host });
const slug = $derived(slugAgentName(name));
const ready = $derived(canCreateAgent(draft, taken) && !creating);
const command = $derived(`herrscher ${agentCreateArgv(draft).map(shellQuote).join(" ")}`);
const problem = $derived(agentNameProblem(name, taken));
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
const nameNoteId = "agent-create-name-note";
const notice = $derived(createFailure ?? listingFailure);
const backendGroups: SelectGroup[] = [
  {
    label: null,
    options: [
      { value: "", label: t("agents.create.backendDefault") },
      ...agentBackends.map((backendName) => ({ value: backendName, label: backendName })),
    ],
  },
];
const hostGroups = $derived<SelectGroup[]>([
  {
    label: null,
    options: [
      { value: "", label: t("agents.create.hostDefault") },
      ...hosts.map((hostName) => ({ value: hostName, label: hostName })),
    ],
  },
]);

onMount(() => {
  void loadChoices();
});

async function loadChoices() {
  const listing = await loadHosts(language);
  if (listing.ok) {
    hosts = listing.items;
  } else {
    listingFailure = listing.failure;
  }
}

async function create() {
  if (!ready) {
    return;
  }
  const created = slug;
  creating = true;
  createFailure = null;
  refusal = null;
  const outcome = await runCommand(agentCreateArgv(draft), language);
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

<Dialog compact title={t("agents.create.title")} closeLabel={t("agents.create.close")} onclose={() => onclose(null)}>
  {#snippet hints()}
    <Kbd>{t("keys.escape")}</Kbd>
  {/snippet}
  <Field variant="form" term={t("agents.create.name")}>
    <TextField
      bind:value={name}
      width="200px"
      inset="9px"
      label={t("agents.create.name")}
      placeholder={t("agents.create.namePlaceholder")}
      describedby={nameNote === null ? undefined : nameNoteId}
      focusOnMount
    />
    {#if nameNote !== null}
      <Text id={nameNoteId} size="xs" tone={nameNote.tone}>{nameNote.text}</Text>
    {/if}
  </Field>
  <Field variant="form" term={t("agents.create.soul")}>
    <TextArea
      bind:value={soul}
      framed
      label={t("agents.create.soul")}
      placeholder={t("agents.create.soulPlaceholder")}
    />
  </Field>
  <Separator />
  <Field variant="form" term={t("agents.create.backend")}>
    <Select bind:value={backend} framed width="230px" label={t("agents.create.backend")} groups={backendGroups} />
  </Field>
  <Field variant="form" term={t("agents.create.host")}>
    <Select bind:value={host} framed width="160px" label={t("agents.create.host")} groups={hostGroups} />
  </Field>
  {#if refusal !== null}
    <Notice lead={t("agents.create.notCreated")} detail={refusal} />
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
      {t("agents.create.submit")}
    </Button>
  {/snippet}
</Dialog>
