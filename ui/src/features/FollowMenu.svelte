<script lang="ts">
import { tick } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Button,
  Check,
  Chip,
  Copy,
  Icon,
  IconButton,
  MenuItem,
  MenuList,
  Monitor,
  Popover,
  Share2,
  SquareTerminal,
  Stack,
  Text,
} from "../lib/ui";
import { followSurfaces, gatewayTitle, nextSurfaceIndex, surfaceKey, terminalCommand } from "../model/follow";
import type { Session } from "../model/sessions";
import { gatewayGlyph } from "./gateway";

interface Props {
  session: Session;
}

let { session }: Props = $props();

const { t } = useLocale();
const surfaces = $derived(followSurfaces(session.gateways));
const gatewayNames = $derived(
  surfaces.flatMap((surface) => (surface.kind === "gateway" ? [surface.name] : [])),
);
const triggerLabel = $derived(
  gatewayNames.length === 0
    ? t("follow.button")
    : t("follow.buttonOn"),
);
const namedLabel = $derived(
  gatewayNames.length === 0 ? undefined : t("follow.buttonNamed", { gateways: gatewayNames.join(", ") }),
);

let open = $state(false);
let copied = $state(false);
let triggerButton = $state<HTMLButtonElement | undefined>(undefined);
let wrapper = $state<HTMLDivElement | undefined>(undefined);

function rows(): HTMLElement[] {
  return Array.from(wrapper?.querySelectorAll<HTMLElement>("[data-surface]") ?? []);
}

function focusRow(index: number) {
  rows()[index]?.focus();
}

function show() {
  open = true;
  void tick().then(() => focusRow(0));
}

function hide(restoreFocus: boolean) {
  open = false;
  copied = false;
  if (restoreFocus) {
    triggerButton?.focus();
  }
}

function toggle() {
  if (open) {
    hide(true);
  } else {
    show();
  }
}

function within(target: EventTarget | null): boolean {
  return target instanceof Node && wrapper !== undefined && wrapper.contains(target);
}

function onwindowpointerdown(event: PointerEvent) {
  if (open && !within(event.target)) {
    hide(false);
  }
}

function onwindowkeydown(event: KeyboardEvent) {
  if (!open) {
    return;
  }
  if (event.key === "Escape") {
    event.preventDefault();
    hide(true);
    return;
  }
  if (!within(document.activeElement)) {
    return;
  }
  const items = rows();
  const current = items.indexOf(document.activeElement as HTMLElement);
  const next = nextSurfaceIndex(current, items.length, event.key);
  if (next !== null) {
    event.preventDefault();
    focusRow(next);
  }
}

async function copyCommand() {
  try {
    await navigator.clipboard.writeText(terminalCommand);
    copied = true;
  } catch {
    copied = false;
  }
}
</script>

<svelte:window onpointerdown={onwindowpointerdown} onkeydown={onwindowkeydown} />

<Popover bind:wrapper open={open} label={t("follow.label")}>
  {#snippet trigger()}
    <Button
      variant="strong"
      size="sm"
      label={namedLabel}
      expanded={open}
      popup="dialog"
      bind:element={triggerButton}
      onclick={toggle}
    >
      <Icon glyph={Share2} size={14} />
      {triggerLabel}
      {#if gatewayNames.length > 0}
        <Stack direction="row" align="center" gap={1}>
          {#each gatewayNames as name (name)}
            <Icon glyph={gatewayGlyph(name)} size={12} tone="di" />
          {/each}
        </Stack>
      {/if}
    </Button>
  {/snippet}
  <MenuList>
    {#each surfaces as surface (surfaceKey(surface))}
      {#if surface.kind === "here"}
        <MenuItem data-surface tabindex={-1}>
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
        <MenuItem data-surface tabindex={-1}>
          {#snippet leading()}
            <Icon glyph={gatewayGlyph(surface.name)} size={14} tone="tx" />
          {/snippet}
          <Text tone="fg" size="md" weight={500}>{gatewayTitle(surface.name)}</Text>
          <Text size="xs" tone="di">{t("follow.gateway")}</Text>
        </MenuItem>
      {:else}
        <MenuItem data-surface tabindex={-1}>
          {#snippet leading()}
            <Icon glyph={SquareTerminal} size={14} tone="tx" />
          {/snippet}
          <Text tone="fg" size="md" weight={500}>{t("follow.terminal")}</Text>
          <Text size="xs" tone="title" mono>{surface.command}</Text>
          {#snippet trailing()}
            <IconButton
              glyph={copied ? Check : Copy}
              label={copied ? t("follow.copied") : t("follow.copy")}
              size="sm"
              onclick={copyCommand}
            />
          {/snippet}
        </MenuItem>
      {/if}
    {/each}
  </MenuList>
</Popover>
