<script lang="ts">
import type { Snippet } from "svelte";
import IconButton from "./IconButton.svelte";
import { ArrowUp } from "./icons";

interface Props {
  value: string;
  label: string;
  placeholder: string;
  sendLabel: string;
  disabled?: boolean;
  busy?: boolean;
  onsubmit: (text: string) => void;
  toolbar?: Snippet;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  sendLabel,
  disabled = false,
  busy = false,
  onsubmit,
  toolbar,
}: Props = $props();

const ready = $derived(!disabled && !busy && value.trim().length > 0);

function submit() {
  if (ready) {
    onsubmit(value.trim());
  }
}

function onkeydown(event: KeyboardEvent) {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    submit();
  }
}
</script>

<form
  class="composer"
  class:disabled
  onsubmit={(event) => {
    event.preventDefault();
    submit();
  }}
>
  <textarea
    class="field"
    rows="2"
    aria-label={label}
    {placeholder}
    {disabled}
    bind:value
    {onkeydown}
  ></textarea>
  <div class="bar">
    {#if toolbar}
      {@render toolbar()}
    {/if}
    <span class="push"></span>
    <IconButton glyph={ArrowUp} label={sendLabel} variant="send" type="submit" disabled={!ready} />
  </div>
</form>

<style>
  .composer {
    margin: 0 24px 14px;
    border-radius: 14px;
    background: var(--card);
    box-shadow:
      inset 0 0 0 1px var(--line2),
      0 6px 24px rgba(0, 0, 0, 0.4);
    display: flex;
    flex-direction: column;
    transition: box-shadow var(--motion) ease-out;
  }

  .composer:focus-within {
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.22);
  }

  .disabled {
    opacity: 0.6;
  }

  .field {
    resize: none;
    border: 0;
    outline: none;
    background: none;
    color: var(--fg);
    font: 13px / 1.5 var(--font);
    padding: 12px 14px 4px;
    max-height: 200px;
    field-sizing: content;
    min-height: 44px;
  }

  .field::placeholder {
    color: var(--di);
    font-size: 13.5px;
  }

  .bar {
    padding: 6px 8px 8px;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .push {
    flex: 1 1 auto;
  }
</style>
