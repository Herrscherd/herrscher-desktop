<script lang="ts">
import { onMount, tick } from "svelte";
import { type Failure, outcomeFailure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  ArrowUpRight,
  Button,
  Check,
  ChevronDown,
  Chip,
  CollapsibleLabel,
  Copy,
  Icon,
  IconButton,
  LinkGlyph,
  LiveStatus,
  LogoTile,
  Monitor,
  PhoneGlyph,
  Popover,
  Row,
  Segmented,
  Separator,
  Share2,
  Spacer,
  SquareTerminal,
  Stack,
  Switch,
  Text,
} from "../lib/ui";
import { loadDeviceListing } from "../model/creation";
import { fixtureOverlay } from "../model/fixtureOverlay";
import {
  attachCommand,
  type FollowMode,
  type FollowReply,
  followCall,
  followModes,
  followReplyOf,
  followSubLine,
  type GatewayRow,
  gatewayRows,
  phonePairCall,
  phoneSubLine,
  titleParts,
  unfollowCall,
} from "../model/follow";
import type { GatewayCheck } from "../model/gateways";
import { type Reading, readingOutcome } from "../model/listing";
import type { DeviceListing } from "../model/privacy";
import type { Registry } from "../model/registry.svelte";
import type { Session } from "../model/sessions";
import { sendCall } from "../verbs/call";
import GatewayMark from "./GatewayMark.svelte";

interface Props {
  session: Session;
  gatewayChecks: GatewayCheck[];
  blocked?: string | undefined;
  onchanged: () => unknown;
  onconfigure: () => void;
  registry: Registry;
}

let { session, gatewayChecks, blocked = undefined, onchanged, onconfigure, registry }: Props = $props();

type CopyState = "idle" | "copied" | "failed";

interface FollowNotice {
  gateway: string;
  reply: FollowReply;
}

const { t, language } = useLocale();
const gatewayNames = $derived([...new Set(session.gateways.filter((name) => name !== ""))]);
const triggerLabel = $derived(gatewayNames.length === 0 ? t("follow.button") : t("follow.buttonOn"));
const namedLabel = $derived(
  gatewayNames.length === 0 ? undefined : t("follow.buttonNamed", { gateways: gatewayNames.join(", ") }),
);
const modeOptions = followModes.map((mode) => ({ value: mode, label: t(`follow.mode.${mode}`) }));

let open = $state(fixtureOverlay()?.follow ?? false);
let mode = $state<FollowMode>("mirror");
let copyState = $state<CopyState>("idle");
let devices = $state<Reading<DeviceListing> | null>(null);
let actionFailure = $state<Failure | null>(null);
let followNotice = $state<FollowNotice | null>(null);
let pairing = $state(false);
let pairingReply = $state("");
let busyGateway = $state<string | null>(null);
let expected = $state<Record<string, boolean>>({});
let wrapper = $state<HTMLDivElement | undefined>(undefined);

const rows = $derived<GatewayRow[]>(gatewayRows(gatewayChecks, session.gateways, session.follows));
const phoneHint = $derived(
  devices === null
    ? t("follow.loading")
    : devices.ok
      ? phoneSubLine(devices.value, t)
      : t("follow.phoneUnreadable"),
);
const failure = $derived(actionFailure);
const failureMessage = $derived(
  failure === null
    ? ""
    : failure.code === "command_refused"
      ? failure.detail
      : t(`failure.${failure.code}`),
);
const copyMessage = $derived(
  copyState === "copied" ? t("follow.copied") : copyState === "failed" ? t("follow.copyFailed") : "",
);
const copyTone = $derived(copyState === "failed" ? "err" : "ok");
const modeHint = $derived(mode === "mirror" ? t("follow.mirrorHint") : t("follow.transferHint"));

function firstAction(): HTMLElement | null {
  return wrapper?.querySelector<HTMLElement>("[role='dialog'] button:not(:disabled)") ?? null;
}

onMount(() => {
  if (open) {
    void loadReadings();
  }
});

async function loadReadings() {
  devices = await loadDeviceListing(language);
}

function show() {
  open = true;
  void loadReadings();
  void tick().then(() => firstAction()?.focus());
}

function hide() {
  open = false;
  copyState = "idle";
  actionFailure = null;
  followNotice = null;
  pairingReply = "";
}

function toggle() {
  if (open) {
    hide();
  } else {
    show();
  }
}

function within(target: EventTarget | null): boolean {
  return target instanceof Node && wrapper !== undefined && wrapper.contains(target);
}

function onwindowpointerdown(event: PointerEvent) {
  if (open && !within(event.target)) {
    hide();
  }
}

function onwindowfocusout(event: FocusEvent) {
  if (open && within(event.target) && event.relatedTarget !== null && !within(event.relatedTarget)) {
    hide();
  }
}

function checkedOf(row: GatewayRow): boolean {
  return expected[row.name] ?? row.bound;
}

function subOf(row: GatewayRow): string {
  return followSubLine(
    {
      reply: followNotice?.gateway === row.name ? followNotice.reply : null,
      bound: row.bound,
      ready: row.ready,
      follow: row.follow,
    },
    language,
    t,
  );
}

async function setGateway(row: GatewayRow, on: boolean) {
  const call = on
    ? followCall(session.name, row, mode)
    : unfollowCall(session.name, row.name);
  busyGateway = row.name;
  expected[row.name] = on;
  actionFailure = null;
  followNotice = null;
  const outcome = await sendCall(call, language);
  actionFailure = outcomeFailure(outcome);
  if (actionFailure === null && on) {
    const read = readingOutcome(outcome, followReplyOf, "session follow");
    followNotice = read.ok ? { gateway: row.name, reply: read.value } : null;
  }
  if (actionFailure === null) {
    await onchanged();
  }
  delete expected[row.name];
  busyGateway = null;
}

async function pairPhone() {
  pairing = true;
  actionFailure = null;
  pairingReply = "";
  const outcome = await sendCall(phonePairCall(t("follow.phone")), language);
  actionFailure = outcomeFailure(outcome);
  if (outcome.ok && outcome.reply.kind === "done") {
    pairingReply = outcome.reply.text;
  }
  pairing = false;
}

async function copyCommand() {
  try {
    await navigator.clipboard.writeText(attachCommand(session.name));
    copyState = "copied";
  } catch {
    copyState = "failed";
  }
}
</script>

<svelte:window onpointerdown={onwindowpointerdown} onfocusout={onwindowfocusout} />

<Popover
  bind:wrapper
  open={open}
  label={t("follow.label")}
  fid="follow-menu"
  headFid="follow-head"
  compactHead
  inset={{ top: 40, right: 160 }}
  hugging
  onclose={hide}
>
  {#snippet trigger()}
    <Button
      fid="follow-trigger"
      variant="strong"
      size="sm"
      loose
      label={namedLabel ?? triggerLabel}
      title={namedLabel ?? triggerLabel}
      expanded={open}
      popup="dialog"
      onclick={toggle}
      iconEnd={ChevronDown}
      iconEndSize={12}
      iconEndTone="di"
    >
      <Icon glyph={Share2} size={13} />
      <CollapsibleLabel text={triggerLabel} />
      <Stack direction="row" align="center" gapCss="var(--space-3)" marginCss="0 0 0 var(--space-2)">
        {#each gatewayNames as name (name)}
          <GatewayMark svg={registry.brandMark(name)} size={12} tone="di" />
        {/each}
        <Icon glyph={Monitor} size={12} tone="mu" />
      </Stack>
    </Button>
  {/snippet}
  {#snippet header()}
    <Stack direction="row" align="center" grow>
      <Text weight={500} tone="fg" fontSize="var(--fs-13)">{t("follow.label")}</Text>
      <Spacer />
      <Segmented
        label={t("follow.modeLabel")}
        options={modeOptions}
        value={mode}
        onselect={(next) => (mode = next)}
      />
    </Stack>
  {/snippet}
  <Stack>
    <Text as="p" size="caption" tone="di" fid="follow-hint" paddingCss="0 var(--space-10) var(--space-8)">{modeHint}</Text>
    <Row current fid="follow-here">
      <LogoTile><Icon glyph={Monitor} size={14} tone="tx" /></LogoTile>
      <Stack grow>
        <Text size="md" weight={500} tone="fg">{t("follow.here")}</Text>
        <Text size="caption" tone="di">{t("follow.hereHint")}</Text>
      </Stack>
      <Chip tone="ok">{t("follow.hereChip")}</Chip>
    </Row>
    {#each rows as row (row.name)}
      <Row current={checkedOf(row)} fid={`follow-gateway-${row.name}`}>
        <LogoTile><GatewayMark svg={registry.brandMark(row.name)} size={15} tone="tx" /></LogoTile>
        <Stack grow>
          {@const parts = titleParts(row.title)}
          <Text size="md" weight={500} tone="fg">{parts.surface}{parts.channel === "" ? "" : " "}{#if parts.channel !== ""}<Text as="span" size="md" weight={500} tone="mu">{parts.channel}</Text>{/if}</Text>
          <Text size="caption" tone="di">{subOf(row)}</Text>
        </Stack>
        <Switch
          checked={checkedOf(row)}
          label={t("follow.switchLabel", { gateway: row.title })}
          disabled={(!row.ready && !row.bound) || busyGateway === row.name}
          {blocked}
          onchange={(on) => setGateway(row, on)}
        />
      </Row>
    {/each}
    <Row fid="follow-terminal">
      <LogoTile><Icon glyph={SquareTerminal} size={14} tone="tx" /></LogoTile>
      <Stack grow>
        <Text size="md" weight={500} tone="fg">{t("follow.terminal")}</Text>
        <Text size="caption" tone="di"><Text as="span" tone="title" mono fontSize="var(--fs-11)">{attachCommand(session.name)}</Text></Text>
      </Stack>
      <IconButton
        glyph={copyState === "copied" ? Check : Copy}
        label={t("follow.copy")}
        size="sm"
        onclick={copyCommand}
      />
    </Row>
    <Row fid="follow-phone">
      <LogoTile><Icon glyph={PhoneGlyph} size={14} tone="tx" /></LogoTile>
      <Stack grow>
        <Text size="md" weight={500} tone="fg">{t("follow.phone")}</Text>
        <Text size="caption" tone="di">{phoneHint}</Text>
      </Stack>
      <Button variant="outline" size="sm" icon={LinkGlyph} iconSize={12} disabled={pairing} {blocked} onclick={pairPhone}>
        {t("follow.phoneLink")}
      </Button>
    </Row>
    {#if pairingReply !== ""}
      <Text as="p" size="caption" role="status" wrap="pre" paddingCss="0 var(--space-8) var(--space-8)">{pairingReply}</Text>
    {/if}
    <Stack marginCss="var(--space-4) 0">
      <Separator />
    </Stack>
    <Stack direction="row" align="center" gapCss="var(--space-8)" paddingCss="var(--space-6) var(--space-8) var(--space-4)" fid="follow-foot">
      <Text size="caption" tone="di">{t("follow.defaultsHint")}</Text>
      <Spacer />
      <Button variant="ghost" size="sm" iconSize={12} label={t("follow.configure")} iconEnd={ArrowUpRight} onclick={onconfigure}>
        {t("follow.configure")}
      </Button>
    </Stack>
  </Stack>
  {#if failure !== null}
    <Text as="p" size="caption" tone="err" role="alert" paddingCss="var(--space-8) var(--space-10)">{failureMessage}</Text>
  {/if}
  <LiveStatus message={copyMessage} tone={copyTone} />
</Popover>

