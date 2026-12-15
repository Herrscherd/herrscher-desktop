<script lang="ts">
import { tick } from "svelte";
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
  MenuItem,
  MenuList,
  Monitor,
  Popover,
  Radio,
  Share2,
  SquareTerminal,
  Stack,
  Text,
} from "../lib/ui";
import { fixtureOverlay } from "../model/fixtureOverlay";
import { loadGatewayChecks } from "../model/creation";
import { followButton, gatewayTitle, surfaceKey, terminalCommand } from "../model/follow";
import type { Session } from "../model/sessions";

interface Props {
  session: Session;
}

let { session }: Props = $props();

type CopyState = "idle" | "copied" | "failed";

const { language, t } = useLocale();
let configured = $state<string[]>([]);
const button = $derived(followButton(configured, session.gateways));
const surfaces = $derived(button.surfaces);
const gatewayNames = $derived(button.gateways);

$effect(() => {
  void loadGatewayChecks(language).then((reading) => {
    configured = reading.ok ? reading.value.map((check) => check.name) : [];
  });
});
const triggerLabel = $derived(
  gatewayNames.length === 0
    ? t("follow.button")
    : t("follow.buttonOn"),
);
const namedLabel = $derived(
  gatewayNames.length === 0 ? undefined : t("follow.buttonNamed", { gateways: gatewayNames.join(", ") }),
);

let open = $state(fixtureOverlay()?.follow ?? false);
let copyState = $state<CopyState>("idle");
let wrapper = $state<HTMLDivElement | undefined>(undefined);

const copyMessage = $derived(
  copyState === "copied" ? t("follow.copied") : copyState === "failed" ? t("follow.copyFailed") : "",
);
const copyTone = $derived(copyState === "failed" ? "err" : "ok");

function firstAction(): HTMLElement | null {
  return wrapper?.querySelector<HTMLElement>("[role='dialog'] button") ?? null;
}

function show() {
  open = true;
  void tick().then(() => firstAction()?.focus());
}

function hide() {
  open = false;
  copyState = "idle";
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

async function copyCommand() {
  try {
    await navigator.clipboard.writeText(terminalCommand);
    copyState = "copied";
  } catch {
    copyState = "failed";
  }
}
</script>

<svelte:window onpointerdown={onwindowpointerdown} onfocusout={onwindowfocusout} />

<Popover bind:wrapper open={open} label={t("follow.label")} fid="follow-popover" padded onclose={hide}>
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
      iconSize={12}
    >
      <Icon glyph={Share2} size={13} />
      <CollapsibleLabel text={triggerLabel} />
      <Stack direction="row" align="center" gapCss="3px" marginCss="0 0 0 2px">
        {#each gatewayNames as name (name)}
          <Icon glyph={Radio} size={12} tone="di" />
        {/each}
        <Icon glyph={Monitor} size={12} tone="mu" />
      </Stack>
    </Button>
  {/snippet}
  <MenuList>
    {#each surfaces as surface (surfaceKey(surface))}
      {#if surface.kind === "here"}
        <MenuItem current>
          {#snippet leading()}
            <Icon glyph={Monitor} size={14} tone="tx" />
          {/snippet}
          <Text tone="fg" size="md" weight={500}>{t("follow.here")}</Text>
          <Text size="xs" tone="di">{t("follow.hereHint")}</Text>
          {#snippet trailing()}
            <Chip tone="ok">{t("follow.hereChip")}</Chip>
          {/snippet}
        </MenuItem>
      {:else if surface.kind === "gateway"}
        <MenuItem>
          {#snippet leading()}
            <Icon glyph={Radio} size={14} tone="tx" />
          {/snippet}
          <Text tone="fg" size="md" weight={500}>{gatewayTitle(surface.name)}</Text>
          <Text size="xs" tone="di">{t("follow.gateway")}</Text>
        </MenuItem>
      {:else}
        <MenuItem>
          {#snippet leading()}
            <Icon glyph={SquareTerminal} size={14} tone="tx" />
          {/snippet}
          <Text tone="fg" size="md" weight={500}>{t("follow.terminal")}</Text>
          <Text size="xs" tone="title" mono>{surface.command}</Text>
          {#snippet trailing()}
            <IconButton
              glyph={copyState === "copied" ? Check : Copy}
              label={copyState === "copied" ? t("follow.copied") : t("follow.copy")}
              size="sm"
              onclick={copyCommand}
            />
          {/snippet}
        </MenuItem>
      {/if}
    {/each}
  </MenuList>
  <LiveStatus message={copyMessage} tone={copyTone} />
</Popover>
