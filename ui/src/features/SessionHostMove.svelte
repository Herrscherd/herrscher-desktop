<script lang="ts">
import { type Snippet, untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  ArrowRight,
  ArrowRightLeft,
  Button,
  Chip,
  CircleCheck,
  CircleDashed,
  Icon,
  type IconGlyph,
  Inset,
  Listbox,
  ListboxHeading,
  ListboxOption,
  ListboxState,
  Notice,
  Picker,
  PickerSplit,
  Plus,
  Separator,
  Spacer,
  Stack,
  Text,
  type Tone,
  TriangleAlert,
} from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import {
  firstDestination,
  hostLine,
  hostValueOf,
  loadMoveForecast,
  type MoveFact,
  type MoveFactKind,
  type MoveForecast,
  moveFacts,
  sessionMoveCall,
} from "../model/hostMove";
import { type HostRow, hostTable, sessionsOnHost } from "../model/hosts";
import { isSessionBusy, runSessionAction } from "../model/sessionAction";
import type { Session } from "../model/sessions";
import { vendorNames } from "../model/vendors";
import { callFailure } from "../verbs/call";
import { hostGlyph } from "./hostGlyph";

interface Props {
  session: Session;
  hosts: HostRow[];
  sessionHosts: readonly string[];
  disabled?: boolean;
  align?: "lane" | "end";
  chevron?: boolean;
  initiallyOpen?: boolean;
  onmoved: () => unknown;
  onaddhost: () => void;
  content: Snippet<[{ open: boolean }]>;
}

let {
  session,
  hosts,
  sessionHosts,
  disabled = false,
  align = "end",
  chevron = false,
  initiallyOpen = false,
  onmoved,
  onaddhost,
  content: triggerContent,
}: Props = $props();

const factGlyphs: Record<MoveFactKind, IconGlyph> = {
  refused: TriangleAlert,
  ready: CircleCheck,
  waits: TriangleAlert,
  continues: CircleDashed,
};
const factTones: Record<MoveFactKind, Tone> = {
  refused: "ci-failed",
  ready: "sage",
  waits: "warn",
  continues: "di",
};

const { language, t } = useLocale();
const vendorName = vendorNames();
const uid = $props.id();
const list = new ListboxState();

let open = $state(untrack(() => initiallyOpen));
let destination = $state("");
let forecast = $state<MoveForecast | null>(null);
let failure = $state<Failure | null>(null);
let checks = 0;
let shownSession = "";

const listed = $derived(hosts.length > 0);
const rows = $derived(hostTable(hosts));
const chosen = $derived(rows.find((host) => hostValueOf(host) === destination));
const origin = $derived(rows.find((host) => hostValueOf(host) === session.host));
const destinationName = $derived(shownHostName(destination));
const busy = $derived(isSessionBusy(session.name));
const facts = $derived<MoveFact[]>(
  forecast === null || chosen === undefined
    ? []
    : moveFacts(forecast, { host: chosen, project: session.project }, vendorName, language, t),
);

$effect(() => {
  if (shownSession !== "" && shownSession !== session.name) {
    open = false;
  }
  shownSession = session.name;
});

$effect(() => {
  if (open && listed) {
    untrack(() => void check(firstDestination(hosts, session.host)));
  }
});

function shownHostName(host: string): string {
  return host === "" ? t("composer.hostLocal") : host;
}

async function check(host: string) {
  const asked = ++checks;
  destination = host;
  list.rest("selected");
  forecast = null;
  failure = null;
  const reading = await loadMoveForecast(session.name, host, language);
  if (asked !== checks) {
    return;
  }
  if (reading.ok) {
    forecast = reading.value;
  } else {
    failure = reading.failure;
  }
}

async function move(close: () => void) {
  const target = session.name;
  const call = sessionMoveCall(target, destination, forecast?.afterTurn);
  const outcome = await runSessionAction(target, () => callFailure(call, language));
  if (outcome.status === "busy" || target !== session.name) {
    return;
  }
  failure = outcome.failure;
  if (outcome.failure === null) {
    close();
    await onmoved();
  }
}
</script>

{#snippet hostOption(host: HostRow, index: number)}
  <ListboxOption
    id={`${uid}-host-${index}`}
    {index}
    fid={`move-host-${host.name}`}
    detailed
    selected={hostValueOf(host) === destination}
    onchoose={() => void check(hostValueOf(host))}
  >
    <Icon glyph={hostGlyph(host)} size={14} tone="title" />
    <Stack grow>
      <Stack direction="row" align="center" gapCss="var(--space-8)">
        <Text size="md" leading="tight" truncate>{shownHostName(hostValueOf(host))}</Text>
        {#if hostValueOf(host) === session.host}
          <Chip size="xs">{t("move.current")}</Chip>
        {/if}
        {#if host.ephemeral}
          <Chip tone="info" size="xs">{t("fleet.hosts.ephemeral")}</Chip>
        {/if}
      </Stack>
      <Text size="xs" tone="di" leading="tight" truncate>{hostLine(host, host.sessions ?? sessionsOnHost(host, sessionHosts), language, t)}</Text>
    </Stack>
  </ListboxOption>
{/snippet}

{#snippet factRow(fact: MoveFact)}
  <Stack direction="row" align="center" gapCss="var(--space-8)" minHeight="var(--space-24)">
    <Icon glyph={factGlyphs[fact.kind]} size={13} tone={factTones[fact.kind]} />
    <Text size="sm" tone="mu" grow>{fact.text}</Text>
    {#if fact.detail !== ""}
      <Text size="xs" tone="di" numeric wrap="nowrap">{fact.detail}</Text>
    {/if}
  </Stack>
{/snippet}

<Picker
  variant="ghost"
  label={t("move.hostTitle")}
  triggerLabel={t("panel.changeHostOf", { host: shownHostName(session.host) })}
  fid="move-panel"
  bind:open
  width={680}
  chevron={chevron && open ? "up" : false}
  triggerGap={chevron && open ? 6 : 4}
  headless
  flush
  snapped={false}
  {align}
  {disabled}
>
  {#snippet content()}
    {@render triggerContent({ open })}
  {/snippet}
  {#snippet panel({ close })}
    <PickerSplit sideWidth="var(--size-252)">
      {#snippet side()}
        <Listbox id={`${uid}-hosts`} label={t("move.hosts")} {list} tabbable>
          <ListboxHeading dense>{t("move.hosts")}</ListboxHeading>
          {#each rows as host, index (host.name)}
            {@render hostOption(host, index)}
          {/each}
        </Listbox>
        <Stack marginCss="var(--space-4) 0">
          <Separator />
        </Stack>
        <Button
          variant="ghost"
          size="item"
          icon={Plus}
          fid="move-add"
          onclick={() => {
            close();
            onaddhost();
          }}
        >
          {t("move.add")}
        </Button>
      {/snippet}
      <Stack grow gapCss="var(--space-10)" paddingCss="var(--space-8) var(--space-10)">
        <Stack direction="row" align="center" gapCss="var(--space-8)" fid="move-head">
          <Text weight={500} tone="fg" grow>{t("move.title", { host: destinationName })}</Text>
          {#if forecast?.afterTurn}
            <Text size="xs" tone="di">{t("move.betweenTurns")}</Text>
          {/if}
        </Stack>
        <Inset tone="path" fid="move-path">
          <Icon glyph={hostGlyph(origin)} size={13} />
          <Text size="sm" tone="mu">{shownHostName(session.host)}</Text>
          <Icon glyph={ArrowRight} size={13} tone="di" />
          <Icon glyph={hostGlyph(chosen)} size={13} />
          <Text size="sm" tone="fg">{destinationName}</Text>
          <Spacer />
          <Text mono fontSize="var(--fs-11)" tone="di" truncate>{session.branch}</Text>
        </Inset>
        <Stack minHeight="var(--space-120)" gapCss="normal" fid="move-facts">
          {#if failure !== null}
            <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
          {:else if forecast === null}
            <Text as="p" size="sm" tone="di" role="status" lineHeight="var(--space-24)">{t("move.checking", { host: destinationName })}</Text>
          {:else}
            {#each facts as fact (fact.text)}
              {@render factRow(fact)}
            {/each}
          {/if}
        </Stack>
        <Stack direction="row" align="center" gapCss="var(--space-8)" marginCss="auto 0 0" fid="move-foot">
          <Text size="xs" tone="di" grow>{forecast?.pendingApproval ? t("move.approval") : ""}</Text>
          <Button variant="ghost" size="sm" disabled={busy} onclick={close}>{t("panel.cancelAction")}</Button>
          <Button
            variant="primary"
            size="sm"
            icon={ArrowRightLeft}
            iconSize={13}
            iconStrokeWidth={2}
            disabled={disabled || busy || forecast?.possible !== true}
            onclick={() => void move(close)}
          >
            {t("move.confirm")}
          </Button>
        </Stack>
      </Stack>
    </PickerSplit>
  {/snippet}
</Picker>
