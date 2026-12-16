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
  Stack,
  Text,
  TextArea,
  TextField,
} from "../lib/ui";
import { type AgentDraft, agentCreateArgv, canCreateAgent } from "../model/agentCreation";
import {
  type AgentEdit,
  colorChoices,
  colorEdits,
  editArgv,
  modelEdits,
  refusalMessage,
  saveAgentEdits,
  takenColors,
} from "../model/agentFields";
import { agentNameProblem, slugAgentName } from "../model/agentName";
import type { AgentOption } from "../model/agents";
import { loadHosts } from "../model/creation";
import { detailOrNoDetail, failureDetail, failureLead } from "../model/failure";
import { checkReady, type KindCheck, noticeLook, stateLook } from "../model/health";
import type { HealthSource } from "../model/health.svelte";
import { shellQuote } from "../model/shellQuote";
import { vendorHealthGroup } from "../model/vendors";
import ColorSwatches from "./ColorSwatches.svelte";

interface Props {
  health: HealthSource;
  agents: AgentOption[];
  onclose: (created: string | null) => void;
}

let { agents, onclose, health }: Props = $props();

const { language, t } = useLocale();
let name = $state("");
let soul = $state("");
let backend = $state("");
let host = $state("");
let hosts = $state<string[]>([]);
let backendKinds = $state<KindCheck[]>([]);
let hostFailure = $state<Failure | null>(null);
let backendFailure = $state<Failure | null>(null);
let loadingChoices = $state(true);
let creating = $state(false);
let createFailure = $state<Failure | null>(null);
let color = $state("");
let model = $state("");
let refusal = $state<string | null>(null);
let createdName = $state<string | null>(null);

const taken = $derived(agents.map((agent) => agent.name));
const swatchesTaken = $derived(takenColors(agents, ""));
const swatchChoices = $derived(colorChoices(swatchesTaken));
const draft = $derived<AgentDraft>({ name, soul, backend, host });
const slug = $derived(slugAgentName(name));
const ready = $derived(canCreateAgent(draft, taken) && !creating && createdName === null);
const followUps = $derived<AgentEdit[]>([...colorEdits(color), ...modelEdits(model)]);
const command = $derived(
  [agentCreateArgv(draft), ...followUps.map((edit) => editArgv(slug, edit))]
    .map((argv) => `herrscher ${argv.map(shellQuote).join(" ")}`)
    .join(" && "),
);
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
const listingFailed = $derived(hostFailure !== null || backendFailure !== null);
const backendNotes = $derived(
  backendKinds.flatMap((kind) => {
    const note = checkReady(kind.state) ? null : (kind.remedy ?? kind.detail);
    return note === null ? [] : [{ name: kind.name, look: noticeLook(note) }];
  }),
);
const backendGroups = $derived<SelectGroup[]>([
  {
    label: null,
    options: [
      { value: "", label: t("agents.create.backendDefault") },
      ...backendKinds.map((kind) => ({
        value: kind.name,
        label: checkReady(kind.state)
          ? kind.name
          : t("agents.create.backendOption", { name: kind.name, state: t(stateLook(kind.state).key) }),
        disabled: !checkReady(kind.state),
      })),
    ],
  },
]);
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
  loadingChoices = true;
  hostFailure = null;
  backendFailure = null;
  const [hostListing, backendReading] = await Promise.all([
    loadHosts(language),
    health.readKinds(language, vendorHealthGroup),
  ]);
  hosts = hostListing.ok ? hostListing.items : [];
  hostFailure = hostListing.ok ? null : hostListing.failure;
  backendKinds = backendReading.ok ? backendReading.value : [];
  backendFailure = backendReading.ok ? null : backendReading.failure;
  loadingChoices = false;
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
  const configured = await saveAgentEdits(created, followUps, language);
  creating = false;
  if (configured.ok) {
    onclose(created);
  } else {
    refusal = refusalMessage(configured, t);
  }
}
</script>

<Dialog compact title={t("agents.create.title")} closeLabel={t("agents.create.close")} onclose={() => onclose(createdName)}>
  {#snippet hints()}
    <Kbd>{t("keys.escape")}</Kbd>
  {/snippet}
  <Field variant="form" term={t("agents.create.name")}>
    <Stack direction="row" align="center" gapCss="16px">
      <TextField
        bind:value={name}
        width="200px"
        inset="9px"
        label={t("agents.create.name")}
        placeholder={t("agents.create.namePlaceholder")}
        describedby={nameNote === null ? undefined : nameNoteId}
        focusOnMount
      />
      <ColorSwatches taken={swatchesTaken} choices={swatchChoices} value={color} disabled={creating} onpick={(next) => (color = next)} />
    </Stack>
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
    <Stack direction="row" align="center" gapCss="8px">
      <Select bind:value={backend} framed width="230px" label={t("agents.create.backend")} groups={backendGroups} />
      <TextField bind:value={model} width="160px" label={t("agents.field.model")} placeholder={t("agents.notSet")} />
    </Stack>
  </Field>
  <Field variant="form" term={t("agents.create.host")}>
    <Select bind:value={host} framed width="160px" label={t("agents.create.host")} groups={hostGroups} />
  </Field>
  {#if refusal !== null}
    <Notice lead={t("agents.create.notCreated")} detail={refusal} />
  {/if}
  {#if createFailure !== null}
    <Notice
      lead={failureLead(createFailure, t)}
      detail={failureDetail(createFailure, t)}
    />
  {/if}
  {#if hostFailure !== null}
    <Notice
      lead={failureLead(hostFailure, t)}
      detail={failureDetail(hostFailure, t)}
    />
  {/if}
  {#if backendFailure !== null}
    <Notice
      lead={failureLead(backendFailure, t)}
      detail={failureDetail(backendFailure, t)}
    />
  {/if}
  {#each backendNotes as note (note.name)}
    <Text size="xs" tone="warn">{t("agents.create.backendNote", { name: note.name, note: t(note.look.key, note.look.params) })}</Text>
  {/each}
  {#snippet footer()}
    <Icon glyph={SquareTerminal} size={13} tone="di" />
    <Text size="xs" tone="di" mono truncate width="100%" minWidth="0">{command}</Text>
    {#if creating}
      <Text size="xs" tone="di">{t("agents.create.creating")}</Text>
    {:else if loadingChoices}
      <Text size="xs" tone="di">{t("agents.create.loadingChoices")}</Text>
    {/if}
    {#if listingFailed}
      <Button variant="ghost" size="sm" loose disabled={loadingChoices} onclick={() => void loadChoices()}>
        {t("agents.create.retry")}
      </Button>
    {/if}
    <Button variant="ghost" size="sm" loose onclick={() => onclose(createdName)}>{t("agents.create.cancel")}</Button>
    <Button variant="primary" size="sm" loose disabled={!ready} onclick={() => void create()}>
      {t("agents.create.submit")}
    </Button>
  {/snippet}
</Dialog>
