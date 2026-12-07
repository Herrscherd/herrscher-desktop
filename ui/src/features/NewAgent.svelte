<script lang="ts">
import { onMount } from "svelte";
import { type Failure, runCommand } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Dialog,
  Field,
  Notice,
  Select,
  type SelectGroup,
  Stack,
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

<Dialog title={t("agents.create.title")} closeLabel={t("agents.create.close")} onclose={() => onclose(null)}>
  <Field term={t("agents.create.name")}>
    <TextField
      bind:value={name}
      label={t("agents.create.name")}
      placeholder={t("agents.create.namePlaceholder")}
      describedby={nameNote === null ? undefined : nameNoteId}
      focusOnMount
    />
  </Field>
  {#if nameNote !== null}
    <Text id={nameNoteId} size="xs" tone={nameNote.tone}>{nameNote.text}</Text>
  {/if}
  <Field term={t("agents.create.soul")}>
    <TextArea
      bind:value={soul}
      label={t("agents.create.soul")}
      placeholder={t("agents.create.soulPlaceholder")}
    />
  </Field>
  <Field term={t("agents.create.backend")}>
    <Select bind:value={backend} label={t("agents.create.backend")} groups={backendGroups} />
  </Field>
  <Field term={t("agents.create.host")}>
    <Select bind:value={host} label={t("agents.create.host")} groups={hostGroups} />
  </Field>
  <Stack direction="row" gap={2} align="center" justify="end">
    {#if creating}
      <Text size="xs" tone="di">{t("agents.create.creating")}</Text>
    {/if}
    <Button variant="ghost" onclick={() => onclose(null)}>{t("agents.create.cancel")}</Button>
    <Button variant="primary" disabled={!ready} onclick={() => void create()}>
      {t("agents.create.submit")}
    </Button>
  </Stack>
  {#if refusal !== null}
    <Notice lead={t("agents.create.notCreated")} detail={refusal} />
  {/if}
  {#if notice !== null}
    <Notice
      lead={t(`failure.${notice.code}`)}
      detail={notice.detail === "" ? t("daemon.noDetail") : notice.detail}
    />
  {/if}
</Dialog>
