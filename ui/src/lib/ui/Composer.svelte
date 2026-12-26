<script lang="ts">
import type { Snippet } from "svelte";
import { composerKeyAction } from "./composerKeys";
import IconButton from "./IconButton.svelte";
import { ArrowUp, Paperclip, Square } from "./icons";

interface Props {
  value: string;
  label: string;
  placeholder: string | Snippet;
  sendLabel: string;
  attachLabel: string;
  onattach: () => void;
  disabled?: boolean;
  busy?: boolean;
  running?: boolean;
  stopLabel?: string;
  onstop?: () => void;
  onsubmit: (text: string) => void;
  onempty: () => void;
  toolbar?: Snippet;
  status?: Snippet;
  dictate?: Snippet | undefined;
  hint?: Snippet;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  sendLabel,
  attachLabel,
  onattach,
  disabled = false,
  busy = false,
  running = false,
  stopLabel = "",
  onstop,
  onsubmit,
  onempty,
  toolbar,
  status,
  dictate = undefined,
  hint,
}: Props = $props();

const narrowestWithStatus = 520;
let width = $state(0);
const roomy = $derived(width === 0 || width >= narrowestWithStatus);
let field = $state<HTMLTextAreaElement | undefined>(undefined);
const blocked = $derived(disabled || busy);
const plainPlaceholder = $derived(typeof placeholder === "string" ? placeholder : undefined);
const stoppable = $derived(running && onstop !== undefined);

function submit() {
  const text = value.trim();
  if (text === "") {
    field?.focus();
    onempty();
  } else if (!blocked) {
    onsubmit(text);
  }
}

function onkeydown(event: KeyboardEvent) {
  const action = composerKeyAction(event, stoppable);
  if (action === null) {
    return;
  }
  event.preventDefault();
  if (action === "stop") {
    onstop?.();
  } else {
    submit();
  }
}
</script>

<form
  class="composer"
  data-popover-lane
  class:disabled
  bind:clientWidth={width}
  onsubmit={(event) => {
    event.preventDefault();
    submit();
  }}
>
  <div class="entry">
    {#if typeof placeholder !== "string" && value === ""}
      <span class="lead" aria-hidden="true">{@render placeholder()}</span>
    {/if}
    <textarea
      class="field"
      rows="1"
      aria-label={label}
      placeholder={plainPlaceholder}
      {disabled}
      bind:value
      bind:this={field}
      {onkeydown}
    ></textarea>
  </div>
  <div class="bar">
    <IconButton glyph={Paperclip} label={attachLabel} disabled={blocked} onclick={onattach} />
    {#if toolbar}
      {@render toolbar()}
    {/if}
    <span class="push"></span>
    {#if status && roomy}
      {@render status()}
    {/if}
    {@render dictate?.()}
    {#if stoppable}
      {#if hint && roomy}
        <span class="hint">{@render hint()}</span>
      {/if}
      <IconButton glyph={Square} label={stopLabel} variant="stop" onclick={() => onstop?.()} />
    {:else}
      <IconButton glyph={ArrowUp} label={sendLabel} variant="send" type="submit" disabled={blocked} />
    {/if}
  </div>
</form>

<style>
  .composer {
    border-radius: 14px;
    background: var(--card);
    box-shadow:
      inset 0 0 0 1px var(--line2),
      var(--shadow);
    display: flex;
    flex-direction: column;
    transition: box-shadow var(--motion) ease-out;
  }

  .composer:has(.field:focus) {
    box-shadow: inset 0 0 0 1px var(--line3);
  }

  .disabled {
    opacity: 0.6;
  }

  .entry {
    position: relative;
    display: grid;
  }

  .lead {
    position: absolute;
    inset: 0;
    padding: var(--space-11) var(--space-14) var(--space-4);
    overflow: hidden;
    color: var(--di);
    font: var(--fs-13-5) / 1.45 var(--font);
    text-overflow: ellipsis;
    white-space: nowrap;
    pointer-events: none;
  }

  .field {
    resize: none;
    border: 0;
    outline: none;
    background: none;
    color: var(--fg);
    font: var(--fs-13-5) / 1.45 var(--font);
    padding: var(--space-11) var(--space-14) var(--space-4);
    max-height: 200px;
    field-sizing: content;
  }

  .field::placeholder {
    color: var(--di);
  }

  .bar {
    padding: var(--space-6) var(--space-8) var(--space-8);
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .push {
    flex: 1 1 auto;
  }

  .hint {
    margin-right: var(--space-6);
    display: inline-flex;
    align-items: center;
    gap: var(--space-6);
    font-size: var(--fs-11-5);
    color: var(--di);
    white-space: nowrap;
  }
</style>
