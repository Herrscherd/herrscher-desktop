<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";
import Icon from "./Icon.svelte";
import { Sparkles } from "./icons";

interface Props extends Fidable {
  value?: string;
  label: string;
  placeholder: string;
  tinted?: boolean;
  disabled?: boolean;
  onsubmit: () => void;
  children?: Snippet | undefined;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  tinted = false,
  disabled = false,
  onsubmit,
  children = undefined,
  fid = undefined,
}: Props = $props();

let input: HTMLInputElement | undefined = $state();

export function focus(): void {
  input?.focus();
}

function submitOnEnter(event: KeyboardEvent): void {
  if (event.key === "Enter" && !event.isComposing) {
    event.preventDefault();
    onsubmit();
  }
}
</script>

<div class="prompt" class:tinted data-fid={fid}>
  <span class="glyph"><Icon glyph={Sparkles} size={14} /></span>
  <input
    bind:this={input}
    class="field"
    type="text"
    autocomplete="off"
    aria-label={label}
    {placeholder}
    {disabled}
    bind:value
    onkeydown={submitOnEnter}
  />
  {@render children?.()}
</div>

<style>
  .prompt {
    display: flex;
    align-items: center;
    flex: none;
    gap: var(--space-8);
    height: 42px;
    padding: 0 var(--space-14);
    border-top: 1px solid var(--line);
    box-sizing: border-box;
  }

  .prompt.tinted {
    --ghost-ink: var(--agent-soft);
    height: 34px;
    padding: 0 var(--space-10);
    border-top: 0;
    border-radius: 8px;
    background: var(--agent-wash);
    box-shadow: inset 0 0 0 1px var(--agent-line);
  }

  .prompt:focus-within {
    box-shadow: inset 0 0 0 2px var(--focus);
  }

  .glyph {
    display: inline-flex;
    flex: none;
    color: var(--agent-soft);
  }

  .field {
    flex: 1 1 auto;
    min-width: 0;
    padding: 0;
    border: 0;
    outline: none;
    background: none;
    font: inherit;
    font-size: var(--fs-12);
    color: var(--tx);
    text-overflow: ellipsis;
  }

  .field::placeholder {
    color: var(--di);
    opacity: 1;
  }

  .tinted .field::placeholder {
    color: var(--agent-soft);
  }
</style>
