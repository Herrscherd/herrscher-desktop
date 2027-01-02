<script lang="ts">
import type { Snippet } from "svelte";
import { tick } from "svelte";
import Button from "./Button.svelte";
import IconButton from "./IconButton.svelte";
import { ChevronDown, ChevronUp, type IconGlyph } from "./icons";
import Popover from "./Popover.svelte";
import type { PopoverAlign } from "./popoverLeft";
import type { Tone } from "./tone";

type Close = () => void;

interface Props {
  label: string;
  triggerLabel: string;
  fid?: string | undefined;
  open?: boolean;
  width?: number;
  flush?: boolean;
  padded?: boolean | "roomy";
  snapped?: boolean;
  chevron?: boolean | "up";
  chevronTone?: Tone;
  variant?: "secondary" | "ghost" | "outline";
  disabled?: boolean;
  blocked?: string | undefined;
  triggerGap?: 4 | 5 | 6 | undefined;
  popoverGap?: number | undefined;
  popoverShift?: number | undefined;
  align?: PopoverAlign;
  headless?: boolean;
  footFid?: string | undefined;
  onopen?: () => void;
  glyph?: IconGlyph | undefined;
  content?: Snippet | undefined;
  header?: Snippet<[{ close: Close }]> | undefined;
  panel: Snippet<[{ close: Close }]>;
  footer?: Snippet | undefined;
}

let {
  label,
  triggerLabel,
  fid = undefined,
  open = $bindable(false),
  width,
  flush = false,
  padded = false,
  snapped = true,
  chevron = true,
  chevronTone = "di",
  variant = "secondary",
  disabled = false,
  blocked = undefined,
  triggerGap = undefined,
  popoverGap = undefined,
  popoverShift = undefined,
  align,
  headless = false,
  footFid = undefined,
  onopen,
  glyph = undefined,
  content = undefined,
  header = undefined,
  panel,
  footer = undefined,
}: Props = $props();

let root: HTMLDivElement | undefined = $state();
let keyboardMode = $state(false);
const chevronGlyph = $derived(chevron === "up" ? ChevronUp : chevron ? ChevronDown : undefined);

const close: Close = () => {
  open = false;
};

function show() {
  open = true;
  onopen?.();
  void tick().then(() => root?.querySelector<HTMLElement>("[data-autofocus]")?.focus());
}

function toggle() {
  if (open) {
    close();
  } else {
    show();
  }
}

function within(target: EventTarget | null): boolean {
  return target instanceof Node && root !== undefined && root.contains(target);
}

function onwindowpointer(event: PointerEvent) {
  if (keyboardMode && within(event.target)) {
    keyboardMode = false;
  }
}

function onwindowpointerdown(event: PointerEvent) {
  onwindowpointer(event);
  if (open && !within(event.target)) {
    close();
  }
}

function onwindowfocusout(event: FocusEvent) {
  const next = event.relatedTarget;
  if (open && next !== null && within(event.target) && !within(next)) {
    close();
  }
}

function onwindowkeydown(event: KeyboardEvent) {
  if (within(event.target)) {
    keyboardMode = true;
  }
}
</script>

<svelte:window
  onpointerdown={onwindowpointerdown}
  onpointermove={onwindowpointer}
  onfocusout={onwindowfocusout}
  onkeydowncapture={onwindowkeydown}
/>

{#snippet head()}
  {@render header?.({ close })}
{/snippet}

<div class="picker" class:blocked={blocked !== undefined} data-keyboard={keyboardMode || undefined} bind:this={root}>
  <Popover
    {label}
    {fid}
    {footFid}
    {open}
    {width}
    {align}
    {flush}
    {padded}
    {snapped}
    {headless}
    gap={popoverGap}
    shift={popoverShift}
    fixed
    header={header === undefined ? undefined : head}
    {footer}
    onclose={close}
  >
    {#snippet trigger()}
      {#if glyph !== undefined}
        <IconButton {glyph} label={triggerLabel} size="sm" {disabled} {blocked} expanded={open} popup="dialog" onclick={toggle} />
      {:else}
        <Button
          {variant}
          {disabled}
          {blocked}
          size="sm"
          label={triggerLabel}
          expanded={open}
          popup="dialog"
          iconEnd={chevronGlyph}
          iconEndSize={12}
          iconEndTone={chevronTone}
          gap={triggerGap}
          onclick={toggle}
        >
          {@render content?.()}
        </Button>
      {/if}
    {/snippet}
    {#snippet children()}
      {@render panel({ close })}
    {/snippet}
  </Popover>
</div>

<style>
  .picker {
    display: contents;
  }

  .picker.blocked {
    --disabled-opacity: 1;
  }
</style>
