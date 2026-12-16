<script lang="ts">
import { tick } from "svelte";
import { type Failure, outcomeFailure, runCommand } from "../daemon";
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
  LiveStatus,
  LogoTile,
  Monitor,
  Popover,
  Row,
  Segmented,
  Separator,
  Share2,
  Smartphone,
  Spacer,
  SquareTerminal,
  Stack,
  Switch,
  Text,
} from "../lib/ui";
import { loadDeviceListing, loadGatewayChecks } from "../model/creation";
import {
  attachCommand,
  type FollowMode,
  type FollowReply,
  followArgv,
  followModes,
  followReplyOf,
  followSubLine,
  type GatewayRow,
  gatewayRows,
  phoneNames,
  titleParts,
  unfollowArgv,
} from "../model/follow";
import type { GatewayCheck } from "../model/gateways";
import { type Reading, readingOutcome } from "../model/listing";
import type { DeviceListing } from "../model/privacy";
import type { Registry } from "../model/registry.svelte";
import type { Session } from "../model/sessions";
import GatewayMark from "./GatewayMark.svelte";

interface Props {
  session: Session;
  onchanged: () => unknown;
  onconfigure: () => void;
  registry: Registry;
}

let { session, onchanged, onconfigure, registry }: Props = $props();

type CopyState = "idle" | "copied" | "failed";

interface FollowNotice {
  gateway: string;
  reply: FollowReply;
}

const { t, language } = useLocale();
const gatewayNames = $derived(session.gateways.filter((name) => name !== ""));
const triggerLabel = $derived(gatewayNames.length === 0 ? t("follow.button") : t("follow.buttonOn"));
const namedLabel = $derived(
  gatewayNames.length === 0 ? undefined : t("follow.buttonNamed", { gateways: gatewayNames.join(", ") }),
);
const modeOptions = followModes.map((mode) => ({ value: mode, label: t(`follow.mode.${mode}`) }));

let open = $state(false);
let mode = $state<FollowMode>("mirror");
let copyState = $state<CopyState>("idle");
let gateways = $state<Reading<GatewayCheck[]> | null>(null);
let devices = $state<Reading<DeviceListing> | null>(null);
let actionFailure = $state<Failure | null>(null);
let followNotice = $state<FollowNotice | null>(null);
let busyGateway = $state<string | null>(null);
let expected = $state<Record<string, boolean>>({});
let wrapper = $state<HTMLDivElement | undefined>(undefined);

const rows = $derived<GatewayRow[] | null>(
  gateways?.ok ? gatewayRows(gateways.value, session.gateways) : null,
);
const phones = $derived<string[] | null>(devices?.ok ? phoneNames(devices.value.devices) : null);
const loading = $derived(gateways === null || devices === null);
const gatewayFailure = $derived(gateways !== null && !gateways.ok ? gateways.failure : null);
const failure = $derived(actionFailure ?? gatewayFailure);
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

async function loadReadings() {
  const [gatewayReading, deviceReading] = await Promise.all([
    loadGatewayChecks(language),
    loadDeviceListing(language),
  ]);
  gateways = gatewayReading;
  devices = deviceReading;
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
  if (open && within(event.target) && !within(event.relatedTarget)) {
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
    },
    t,
  );
}

async function setGateway(row: GatewayRow, on: boolean) {
  const argv = on
    ? followArgv(session.name, row.name, mode)
    : unfollowArgv(session.name, row.name);
  busyGateway = row.name;
  expected[row.name] = on;
  actionFailure = null;
  followNotice = null;
  const outcome = await runCommand(argv, language);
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
  onclose={hide}
>
  {#snippet trigger()}
    <Button
      variant="strong"
      size="sm"
      label={namedLabel ?? triggerLabel}
      title={namedLabel ?? triggerLabel}
      expanded={open}
      popup="dialog"
      onclick={toggle}
      iconEnd={ChevronDown}
    >
      <Icon glyph={Share2} size={14} />
      <CollapsibleLabel text={triggerLabel} />
      <Stack direction="row" align="center" gap={1}>
        {#each gatewayNames as name (name)}
          <GatewayMark svg={registry.brandMark(name)} size={12} tone="di" />
        {/each}
        <Icon glyph={Monitor} size={12} tone="mu" />
      </Stack>
    </Button>
  {/snippet}
  {#snippet head()}
    <Stack direction="row" align="center" grow>
      <Text weight={500} tone="fg" fontSize="13px">{t("follow.label")}</Text>
      <Spacer />
      <Segmented
        label={t("follow.modeLabel")}
        options={modeOptions}
        value={mode}
        onselect={(next) => (mode = next)}
      />
    </Stack>
  {/snippet}
  <Stack busy={loading}>
    <Text as="p" size="caption" tone="di" fid="follow-hint" paddingCss="0 10px 8px">{modeHint}</Text>
    {#if gateways === null}
      <Text as="p" size="caption" tone="di" role="status" paddingCss="8px 10px">{t("follow.loading")}</Text>
    {:else if rows !== null}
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
            onchange={(on) => setGateway(row, on)}
          />
        </Row>
      {/each}
    {/if}
    <Row fid="follow-terminal">
      <LogoTile><Icon glyph={SquareTerminal} size={14} tone="tx" /></LogoTile>
      <Stack grow>
        <Text size="md" weight={500} tone="fg">{t("follow.terminal")}</Text>
        <Text size="caption" tone="di"><Text as="span" tone="title" mono fontSize="11px">{attachCommand(session.name)}</Text></Text>
      </Stack>
      <IconButton
        glyph={copyState === "copied" ? Check : Copy}
        label={t("follow.copy")}
        size="sm"
        onclick={copyCommand}
      />
    </Row>
    <Row fid="follow-phone">
      <LogoTile><Icon glyph={Smartphone} size={14} tone="tx" /></LogoTile>
      <Stack grow>
        <Text size="md" weight={500} tone="fg">{t("follow.phone")}</Text>
        <Text size="caption" tone="di">
          {#if devices === null}
            {t("follow.loading")}
          {:else if phones === null}
            {t("follow.phoneUnreadable")}
          {:else if phones.length === 0}
            {t("follow.phoneNone")}
          {:else}
            {t("follow.phonePaired", { names: phones.join(", ") })}
          {/if}
        </Text>
      </Stack>
    </Row>
    <Stack marginCss="4px 0">
      <Separator />
    </Stack>
    <Stack direction="row" align="center" gapCss="8px" paddingCss="6px 8px 4px" fid="follow-foot">
      <Text size="caption" tone="di">{t("follow.defaultsHint")}</Text>
      <Spacer />
      <Button variant="ghost" size="sm" iconSize={12} label={t("follow.configure")} iconEnd={ArrowUpRight} onclick={onconfigure}>
        {t("follow.configure")}
      </Button>
    </Stack>
  </Stack>
  {#if failure !== null}
    <Text as="p" size="caption" tone="err" role="alert" paddingCss="8px 10px">{failureMessage}</Text>
  {/if}
  <LiveStatus message={copyMessage} tone={copyTone} />
</Popover>

