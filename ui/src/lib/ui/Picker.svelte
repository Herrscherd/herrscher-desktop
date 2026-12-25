<script lang="ts">
import type { Snippet } from "svelte";
import { tick } from "svelte";
import Button from "./Button.svelte";
import { ChevronDown } from "./icons";
import Popover from "./Popover.svelte";

type Close = () => void;

interface Props {
  label: string;
  triggerLabel: string;
  fid?: string | undefined;
  open?: boolean;
  width?: number;
  flush?: boolean;
  chevron?: boolean;
  chevronSize?: 12 | 14;
  variant?: "secondary" | "ghost" | "ghostText";
  disabled?: boolean;
  triggerGap?: 4 | 5 | 6 | undefined;
  align?: "start" | "end";
  centerOffset?: number | undefined;
  onopen?: () => void;
  content: Snippet;
  panel: Snippet<[{ close: Close }]>;
}

let {
  label,
  triggerLabel,
  fid = undefined,
  open = $bindable(false),
  width,
  flush = false,
  chevron = true,
  chevronSize = 14,
  variant = "secondary",
  disabled = false,
  triggerGap = undefined,
  align,
  centerOffset = undefined,
  onopen,
  content,
  panel,
}: Props = $props();

let root: HTMLDivElement | undefined = $state();
let keyboardMode = $state(false);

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
  if (open && within(event.target) && !within(event.relatedTarget)) {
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

<div class="picker" data-keyboard={keyboardMode || undefined} bind:this={root}>
  <Popover {label} {fid} {open} {width} {align} {centerOffset} {flush} fixed onclose={close}>
    {#snippet trigger()}
      <Button
        {variant}
        {disabled}
        size="sm"
        label={triggerLabel}
        expanded={open}
        popup="dialog"
        iconEnd={chevron ? ChevronDown : undefined}
        iconEndSize={chevronSize}
        gap={triggerGap}
        onclick={toggle}
      >
        {@render content()}
      </Button>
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
</style>
