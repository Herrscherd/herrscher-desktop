<script lang="ts">
import { onMount, tick } from "svelte";
import { type Failure, runCommandFailure } from "../daemon";
import { loadFixture } from "../fixture/gate";
import { useLocale } from "../i18n/context";
import {
  Button,
  Check,
  ChevronDown,
  Chip,
  CollapsibleLabel,
  Copy,
  Icon,
  IconButton,
  LiveStatus,
  Monitor,
  Popover,
  Radio,
  Segmented,
  Share2,
  Smartphone,
  SquareTerminal,
  Stack,
  Switch,
} from "../lib/ui";
import { loadDeviceListing, loadGatewayChecks } from "../model/creation";
import {
  attachCommand,
  type FollowMode,
  followArgv,
  followModes,
  type GatewayRow,
  gatewayRows,
  phoneNames,
  unfollowArgv,
} from "../model/follow";
import type { GatewayCheck } from "../model/gateways";
import type { Reading } from "../model/listing";
import type { DeviceListing } from "../model/privacy";
import type { Session } from "../model/sessions";
import GatewayMark from "./GatewayMark.svelte";

interface Props {
  session: Session;
  onchanged: () => void;
  onconfigure: () => void;
}

let { session, onchanged, onconfigure }: Props = $props();

type CopyState = "idle" | "copied" | "failed";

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
let wrapper = $state<HTMLDivElement | undefined>(undefined);

const rows = $derived<GatewayRow[] | null>(
  gateways?.ok ? gatewayRows(gateways.value, session.gateways) : null,
);
const phones = $derived<string[] | null>(devices?.ok ? phoneNames(devices.value.devices) : null);
const readFailure = $derived(
  gateways !== null && !gateways.ok
    ? gateways.failure
    : devices !== null && !devices.ok
      ? devices.failure
      : null,
);
const failure = $derived(actionFailure ?? readFailure);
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
  return wrapper?.querySelector<HTMLElement>("[role='dialog'] button") ?? null;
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

async function setGateway(row: GatewayRow, on: boolean) {
  const argv = on
    ? followArgv(session.name, row.name, mode)
    : unfollowArgv(session.name, row.name);
  actionFailure = await runCommandFailure(argv, language);
  if (actionFailure === null) {
    onchanged();
  }
}

onMount(() => {
  void loadFixture().then((fixtures) => {
    if (fixtures?.currentFixture()?.followOpen === true) {
      show();
    }
  });
});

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

<Popover bind:wrapper open={open} label={t("follow.label")} fid="follow-menu" onclose={hide}>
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
          <Icon glyph={Radio} size={12} tone="di" />
        {/each}
        <Icon glyph={Monitor} size={12} tone="mu" />
      </Stack>
    </Button>
  {/snippet}
  {#snippet head()}
    <div class="head" data-fid="follow-head">
      <span class="title">{t("follow.label")}</span>
      <Segmented
        label={t("follow.modeLabel")}
        options={modeOptions}
        value={mode}
        onselect={(next) => (mode = next)}
      />
    </div>
  {/snippet}
  <p class="hint" data-fid="follow-hint">{modeHint}</p>
  {#if rows !== null && phones !== null}
    <div class="row current" data-fid="follow-here">
      <span class="logo"><Icon glyph={Monitor} size={14} tone="tx" /></span>
      <div class="grow">
        <div class="name">{t("follow.here")}</div>
        <div class="sub">{t("follow.hereHint")}</div>
      </div>
      <Chip tone="ok">{t("follow.hereChip")}</Chip>
    </div>
    {#each rows as row (row.name)}
      <div class="row" data-fid={`follow-gateway-${row.name}`}>
        <span class="logo"><GatewayMark name={row.name} title={row.title} /></span>
        <div class="grow">
          <div class="name">{row.title}</div>
          <div class="sub">
            {row.ready || row.bound ? t(row.bound ? "follow.gatewayOn" : "follow.gatewayOff") : t("follow.gatewayNotReady")}
          </div>
        </div>
        <Switch
          checked={row.bound}
          label={t("follow.switchLabel", { gateway: row.title })}
          disabled={!row.ready && !row.bound}
          onchange={(on) => setGateway(row, on)}
        />
      </div>
    {/each}
    <div class="row" data-fid="follow-terminal">
      <span class="logo"><Icon glyph={SquareTerminal} size={14} tone="tx" /></span>
      <div class="grow">
        <div class="name">{t("follow.terminal")}</div>
        <div class="sub mono">{attachCommand(session.name)}</div>
      </div>
      <IconButton
        glyph={copyState === "copied" ? Check : Copy}
        label={t("follow.copy")}
        size="sm"
        onclick={copyCommand}
      />
    </div>
    <div class="row" data-fid="follow-phone">
      <span class="logo"><Icon glyph={Smartphone} size={14} tone="tx" /></span>
      <div class="grow">
        <div class="name">{t("follow.phone")}</div>
        <div class="sub">
          {phones.length === 0 ? t("follow.phoneNone") : t("follow.phonePaired", { names: phones.join(", ") })}
        </div>
      </div>
    </div>
    <div class="sep"></div>
    <div class="foot" data-fid="follow-foot">
      <span class="grow">{t("follow.defaultsHint")}</span>
      <Button variant="ghost" size="sm" label={t("follow.configure")} onclick={onconfigure}>
        {t("follow.configure")}
      </Button>
    </div>
  {:else if failure !== null}
    <p class="failure" role="alert">{failureMessage}</p>
  {/if}
  <LiveStatus message={copyMessage} tone={copyTone} />
</Popover>

<style>
  .head {
    width: 100%;
    height: 40px;
    padding: 0 6px 0 10px;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .title {
    flex: 1;
    font-size: 13px;
    font-weight: 500;
    color: var(--fg);
  }

  .hint {
    margin: 0;
    padding: 0 10px 8px;
    font-size: 11.5px;
    color: var(--di);
  }

  .row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px;
    border-radius: 6px;
  }

  .row.current {
    background: rgba(255, 255, 255, 0.04);
  }

  .logo {
    width: 28px;
    height: 28px;
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 7px;
    background: #0c0c0c;
  }

  .grow {
    flex: 1;
    min-width: 0;
  }

  .name {
    font-size: 12.5px;
    font-weight: 500;
    color: var(--fg);
  }

  .sub {
    font-size: 11.5px;
    color: var(--di);
  }

  .sub.mono {
    font-family: "JetBrains Mono", ui-monospace, monospace;
    font-size: 11px;
    color: var(--tx);
  }

  .sep {
    height: 1px;
    margin: 4px 0;
    background: var(--line);
  }

  .foot {
    padding: 6px 8px 4px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11.5px;
    color: var(--di);
  }

  .failure {
    margin: 0;
    padding: 8px 10px;
    font-size: 11.5px;
    color: var(--err);
  }
</style>
