<script lang="ts">
import type { Snippet } from "svelte";
import { tick } from "svelte";
import Button from "./Button.svelte";
import { ChevronDown } from "./icons";
import Popover from "./Popover.svelte";

type Close = (restoreFocus: boolean) => void;

interface Props {
  label: string;
  triggerLabel: string;
  open?: boolean;
  width?: number;
  flush?: boolean;
  chevron?: boolean;
  chevronSize?: 12 | 14;
  variant?: "secondary" | "ghost";
  triggerGap?: 5 | 6 | undefined;
  align?: "start" | "end";
  onopen?: () => void;
  onkey?: (event: KeyboardEvent, close: Close) => void;
  content: Snippet;
  panel: Snippet<[{ close: Close }]>;
}

let {
  label,
  triggerLabel,
  open = $bindable(false),
  width,
  flush = false,
  chevron = true,
  chevronSize = 14,
  variant = "secondary",
  triggerGap = undefined,
  align,
  onopen,
  onkey,
  content,
  panel,
}: Props = $props();

let root: HTMLDivElement | undefined = $state();
let triggerElement: HTMLButtonElement | undefined = $state();
let keyboardMode = $state(false);

const close: Close = (restoreFocus) => {
  open = false;
  if (restoreFocus) {
    triggerElement?.focus();
  }
};

function show() {
  open = true;
  onopen?.();
  void tick().then(() => root?.querySelector<HTMLElement>("[data-autofocus]")?.focus());
}

function toggle() {
  if (open) {
    close(true);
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
    close(false);
  }
}

function onwindowfocusout(event: FocusEvent) {
  if (open && within(event.target) && !within(event.relatedTarget)) {
    close(false);
  }
}

function onwindowkeydown(event: KeyboardEvent) {
  if (!within(event.target)) {
    return;
  }
  keyboardMode = true;
  if (!open) {
    return;
  }
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    close(true);
    return;
  }
  onkey?.(event, close);
}
</script>

<svelte:window
  onpointerdown={onwindowpointerdown}
  onpointermove={onwindowpointer}
  onfocusout={onwindowfocusout}
  onkeydowncapture={onwindowkeydown}
/>

<div class="picker" data-keyboard={keyboardMode || undefined} bind:this={root}>
  <Popover {label} {open} {width} {align} {flush} fixed>
    {#snippet trigger()}
      <Button
        {variant}
        size="sm"
        tight={chevron && chevronSize === 12}
        label={triggerLabel}
        expanded={open}
        popup="dialog"
        iconEnd={chevron ? ChevronDown : undefined}
        iconSize={chevronSize}
        gap={triggerGap}
        bind:element={triggerElement}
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
