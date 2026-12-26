<script lang="ts">
import { onMount, untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Dialog,
  Field,
  Icon,
  Kbd,
  Laptop,
  Notice,
  Select,
  type SelectGroup,
  type SelectOption,
  Separator,
  SquareTerminal,
  Stack,
  Swatch,
  Switch,
  Text,
  TextField,
} from "../lib/ui";
import { type AccountLogin, loadAccountIdentities } from "../model/accountIdentity";
import {
  type AgentDraft,
  agentCreationPlan,
  canCreateAgent,
  engineKey,
  engineOptions,
  type PlanOutcome,
  planLine,
  runAgentPlan,
} from "../model/agentCreation";
import { creationColors, sameColor, takenColors } from "../model/agentFields";
import { agentNameProblem, slugAgentName } from "../model/agentName";
import { type AgentStudio, defaultTemplate, parseSoulTemplates, soulTemplatesCall, startingTemplates } from "../model/agentStudio";
import { type AgentOption, agentInitial } from "../model/agents";
import { loadHostRows, loadModels } from "../model/creation";
import { daemonResource } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { fixtureOverlay } from "../model/fixtureOverlay";
import type { GatewayCheck } from "../model/gateways";
import { checkReady, identityLabel, type KindCheck, noticeLook, remedyCommand } from "../model/health";
import type { HealthSource } from "../model/health.svelte";
import { type HostRow, remoteHostsOf } from "../model/hosts";
import type { Listing, Reading } from "../model/listing";
import { loadMCPRegistry, type MCPRegistryRow } from "../model/mcp";
import type { ModelOption } from "../model/models";
import { vendorHealthGroup } from "../model/vendors";
import { pluginRead } from "../verbs/call";
import AgentToolChoices from "./AgentToolChoices.svelte";
import BrandMark from "./BrandMark.svelte";
import PlanFailures from "./PlanFailures.svelte";
import StartingSoul from "./StartingSoul.svelte";

interface Props {
  health: HealthSource;
  agents: AgentOption[];
  studio: AgentStudio;
  online: boolean;
  startingTemplate?: string | null;
  onclose: (created: string | null) => void;
}

let { agents, studio, online, startingTemplate = null, onclose, health }: Props = $props();

const { language, t } = useLocale();
const seed = fixtureOverlay()?.newAgent;
const nameNoteId = "agent-create-name-note";

let name = $state(seed?.name ?? "");
let color = $state(seed?.color ?? "");
let pickedTemplate = $state(untrack(() => seed?.template ?? startingTemplate));
let writtenSoul = $state<string | null>(null);
let engine = $state(engineKey(seed?.vendor ?? "", seed?.model ?? ""));
let pickedAccount = $state(seed?.account ?? "");
let host = $state("");
let toggledServers = $state<Record<string, boolean>>({});
let exposed = $state(seed !== undefined);
let pickedGateway = $state(seed?.gateway ?? "");

let engineKinds = $state<KindCheck[]>([]);
let models = $state<ModelOption[]>([]);
let accounts = $state<readonly AccountLogin[]>([]);
let hosts = $state<HostRow[]>([]);
let servers = $state<MCPRegistryRow[] | null>(null);
let gateways = $state<GatewayCheck[] | null>(null);
let listingFailures = $state<Failure[]>([]);
let loadingChoices = $state(true);

let creating = $state(false);
let outcome = $state.raw<PlanOutcome | null>(null);

const templates = daemonResource(() => pluginRead(soulTemplatesCall, language, parseSoulTemplates), {
  online: () => online && studio.announced.has("soulTemplates"),
});
const allTemplates = $derived(templates.value ?? []);
const template = $derived(pickedTemplate ?? defaultTemplate(allTemplates));
const starters = $derived(startingTemplates(allTemplates, template));
const chosenTemplate = $derived(
  writtenSoul === null ? allTemplates.find((candidate) => candidate.name === template) : undefined,
);

const engines = $derived(engineOptions(engineKinds, models, t));
const chosenEngine = $derived(engines.find((option) => option.value === engine));
const vendor = $derived(chosenEngine?.vendor ?? "");
const vendorAccounts = $derived(accounts.filter((login) => login.vendor === vendor));
const account = $derived(vendorAccounts.some((login) => login.name === pickedAccount) ? pickedAccount : "");
const hostNote = $derived(
  hosts.some((row) => row.nearImages && (row.local ? host === "" : row.name === host)),
);
const chosenServers = $derived(
  (servers ?? [])
    .filter((server) => toggledServers[server.name] ?? server.defaultUse)
    .map((server) => server.name),
);
const gateway = $derived((gateways?.find((check) => check.name === pickedGateway) ?? gateways?.[0])?.name ?? "");
const linksBots = $derived(studio.announced.has("setBot"));

const slug = $derived(slugAgentName(name));
const taken = $derived(agents.map((agent) => agent.name));
const draft = $derived<AgentDraft>({
  name,
  soul: writtenSoul ?? chosenTemplate?.soul ?? "",
  tags: chosenTemplate?.tags ?? [],
  backend: vendor,
  model: chosenEngine?.model ?? "",
  account,
  host,
  color,
  servers: chosenServers,
  gateway: exposed && linksBots ? gateway : "",
});
const plan = $derived(agentCreationPlan(draft));
const command = $derived(planLine(plan, studio.positionalCreate));
const created = $derived(outcome?.created === true);
const ready = $derived(canCreateAgent(draft, taken) && !loadingChoices && !creating && !created);
const locked = $derived(creating || created);

const problem = $derived(agentNameProblem(name, taken));
const nameNote = $derived.by(() => {
  if (problem === "invalid") {
    return { text: t("agents.create.nameInvalid"), tone: "err" as const };
  }
  if (problem === "taken") {
    return { text: t("agents.create.nameTaken"), tone: "err" as const };
  }
  return problem === null && slug !== name.trim().toLowerCase()
    ? { text: t("agents.create.nameSaved", { name: slug }), tone: "di" as const }
    : null;
});
const engineNotes = $derived(
  engineKinds.flatMap((kind) => {
    const note = checkReady(kind.state) ? null : (kind.remedy ?? kind.detail);
    if (note === null) {
      return [];
    }
    const look = noticeLook(note);
    const command = remedyCommand(note);
    return [{ name: identityLabel(kind), text: [t(look.key, look.params), command].filter(Boolean).join(" ") }];
  }),
);
const colorOwners = $derived(takenColors(agents, ""));

const accountOptions = $derived<SelectOption[]>([
  { value: "", label: t("agents.create.accountDefault") },
  ...vendorAccounts.map((login) => ({ value: login.name, label: login.name })),
]);
const hostOptions = $derived<SelectOption[]>([
  { value: "", label: t("hosts.local") },
  ...remoteHostsOf(hosts).map((row) => ({ value: row.name, label: row.name })),
]);
const gatewayOptions = $derived<SelectOption[]>(
  (gateways ?? []).map((check) => ({
    value: check.name,
    label: [check.displayName || check.name, check.account].filter((part) => part !== "").join(", "),
  })),
);

function flat(options: SelectOption[]): SelectGroup[] {
  return [{ label: null, options }];
}

function colorLabel(choice: string): string {
  const owner = colorOwners.find((swatch) => sameColor(swatch.color, choice))?.owner;
  return owner === undefined ? choice : t("agents.color.taken", { name: owner });
}

onMount(() => {
  void loadChoices();
});

async function loadChoices() {
  loadingChoices = true;
  const failures: Failure[] = [];
  function listed<T>(listing: Listing<T>): T[] | null {
    if (!listing.ok) {
      failures.push(listing.failure);
    }
    return listing.ok ? listing.items : null;
  }
  function readings<T>(reading: Reading<T[]>): T[] | null {
    return listed(reading.ok ? { ok: true, items: reading.value } : reading);
  }
  const [kindReading, modelListing, identities, hostListing, serverListing, gatewayReading] = await Promise.all([
    health.readKinds(language, vendorHealthGroup),
    loadModels(language),
    loadAccountIdentities(language),
    loadHostRows(language),
    loadMCPRegistry(language),
    health.readGatewayChecks(language),
  ]);
  engineKinds = readings(kindReading) ?? [];
  models = listed(modelListing) ?? [];
  accounts = identities.logins;
  hosts = listed(hostListing) ?? [];
  servers = listed(serverListing)?.filter((server) => server.status !== "disabled") ?? null;
  gateways = readings(gatewayReading);
  listingFailures = failures.filter(
    (failure, index) =>
      failures.findIndex((other) => other.code === failure.code && other.detail === failure.detail) === index,
  );
  loadingChoices = false;
}

function pickTemplate(picked: string) {
  pickedTemplate = picked;
  writtenSoul = null;
}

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

{#snippet engineMark()}<BrandMark name={vendor} size="mark" />{/snippet}
{#snippet hostMark()}<Icon glyph={Laptop} size={13} />{/snippet}
{#snippet unread()}<Text size="xs" tone="di">{t(loadingChoices ? "agents.create.listLoading" : "agents.create.listUnread")}</Text>{/snippet}
{#snippet gatewayMark()}<BrandMark name={gateway} size="mark" />{/snippet}

<Dialog compact title={t("agents.create.title")} closeLabel={t("agents.create.close")} onclose={close}>
  {#snippet hints()}
    <Kbd>{t("keys.escape")}</Kbd>
  {/snippet}
  <Field variant="form" term={t("agents.create.name")}>
    <Stack direction="column" gap={1}>
      <Stack direction="row" align="center" gapCss="var(--space-16)" wrap>
        <TextField
          bind:value={name}
          width="200px"
          inset="9px"
          airy
          strong
          label={t("agents.create.name")}
          placeholder={t("agents.create.namePlaceholder")}
          describedby={nameNote === null ? undefined : nameNoteId}
          readonly={locked}
          focusOnMount
        />
        <Stack direction="row" align="center" gapCss="var(--space-6)">
          {#each creationColors as choice (choice)}
            <Swatch
              portrait
              label={colorLabel(choice)}
              color={choice}
              initial={agentInitial(name)}
              on={sameColor(color, choice)}
              disabled={locked}
              onpick={() => (color = sameColor(color, choice) ? "" : choice)}
            />
          {/each}
        </Stack>
      </Stack>
      {#if nameNote !== null}
        <Text id={nameNoteId} size="xs" tone={nameNote.tone}>{nameNote.text}</Text>
      {/if}
    </Stack>
  </Field>
  <StartingSoul
    {studio}
    templates={starters}
    failure={templates.failure}
    picked={template}
    bind:written={writtenSoul}
    disabled={locked}
    onpick={pickTemplate}
  />
  <Separator />
  <Field variant="form" term={t("agents.create.backend")}>
    <Stack direction="row" align="center" gapCss="var(--space-8)" wrap>
      <Select bind:value={() => chosenEngine?.value ?? "", (next) => (engine = next)} framed width="230px" label={t("agents.create.backend")} groups={flat(engines)} disabled={locked} icon={vendor === "" ? undefined : engineMark} />
      {#if vendorAccounts.length > 0}
        <Select bind:value={() => account, (next) => (pickedAccount = next)} framed width="130px" label={t("agents.create.account")} groups={flat(accountOptions)} disabled={locked} />
      {/if}
    </Stack>
  </Field>
  {#each engineNotes as note (note.name)}
    <Text size="xs" tone="warn">{t("agents.create.backendNote", { name: note.name, note: note.text })}</Text>
  {/each}
  <Field variant="form" term={t("agents.create.host")}>
    <Stack direction="row" align="center" gapCss="var(--space-8)" wrap>
      <Select bind:value={host} framed width="160px" label={t("agents.create.host")} groups={flat(hostOptions)} disabled={locked} icon={hostMark} />
      {#if hostNote}
        <Text size="xs" tone="di">{t("agents.create.hostNearImages")}</Text>
      {/if}
    </Stack>
  </Field>
  <Field variant="form" tall term={t("agents.create.tools")}>
    {#if servers === null}
      {@render unread()}
    {:else}
      <AgentToolChoices {servers} chosen={chosenServers} disabled={locked} ontoggle={(server, on) => { toggledServers[server] = on; }} />
    {/if}
  </Field>
  <Field variant="form" term={t("agents.create.bot")}>
    {#if gateways === null}
      {@render unread()}
    {:else if gateways.length === 0}
      <Text size="xs" tone="di">{t("agents.create.noGateway")}</Text>
    {:else}
      <Stack direction="column" gap={1}>
        <Stack direction="row" align="center" gapCss="var(--space-8)" wrap>
          <Switch bind:checked={exposed} label={t("agents.create.expose")} disabled={locked} />
          <Text size="sm" tone="mu">{t("agents.create.exposeOn")}</Text>
          <Select bind:value={() => gateway, (next) => (pickedGateway = next)} framed width="210px" label={t("agents.create.gateway")} groups={flat(gatewayOptions)} disabled={locked || !exposed} icon={gatewayMark} />
        </Stack>
        {#if exposed && !linksBots}
          <Text size="xs" tone="warn" role="status">{t("agents.create.botUnavailable")}</Text>
        {/if}
      </Stack>
    {/if}
  </Field>
  <Stack direction="column" gapCss="var(--space-8)">
  {#if outcome !== null}
    <PlanFailures {outcome} notCreated={t("agents.create.notCreated")} partial={t("agents.create.partial", { name: slug })} />
  {/if}
  {#each listingFailures as failure (failure)}
    <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
  {/each}
  </Stack>
  {#snippet footer()}
    <Icon glyph={SquareTerminal} size={13} tone="di" />
    <Text size="xs" tone="di" mono truncate width="100%" minWidth="0" title={command}>{command}</Text>
    {#if creating}
      <Text size="xs" tone="di" wrap="nowrap" role="status">{t("agents.create.creating")}</Text>
    {:else if loadingChoices}
      <Text size="xs" tone="di" wrap="nowrap" role="status">{t("agents.create.loadingChoices")}</Text>
    {/if}
    {#if listingFailures.length > 0}
      <Button variant="ghost" size="sm" loose disabled={loadingChoices} onclick={() => void loadChoices()}>
        {t("agents.create.retry")}
      </Button>
    {/if}
    <Button variant="ghost" size="sm" loose onclick={close}>{t(created ? "agents.create.close" : "agents.create.cancel")}</Button>
    <Button variant="primary" size="sm" loose disabled={!ready} onclick={() => void create()}>
      {t("agents.create.submit")}
    </Button>
  {/snippet}
</Dialog>
