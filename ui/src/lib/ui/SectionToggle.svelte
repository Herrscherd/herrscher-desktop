<script lang="ts">
import type { Snippet } from "svelte";
import { ChevronDown } from "./icons";

interface Props {
  title: string;
  open?: boolean;
  children: Snippet;
}

let { title, open = $bindable(true), children }: Props = $props();
const id = $props.id();
</script>

<section class="section">
  <button
    class="toggle"
    type="button"
    aria-expanded={open}
    aria-controls={id}
    onclick={() => {
      open = !open;
    }}
  >
    <span class="title">{title}</span>
    <span class="chevron" data-open={open}>
      <ChevronDown size={12} aria-hidden="true" />
    </span>
  </button>
  {#if open}
    <div {id} class="content">{@render children()}</div>
  {/if}
</section>

<style>
  .toggle {
    width: 100%;
    margin: 0;
    height: auto;
    padding: 8px 14px 3px 11px;
    border: 0;
    display: flex;
    align-items: center;
    gap: 5px;
    background: none;
    color: var(--di);
    font: 500 11px / 1.45 var(--font);
    text-align: left;
    cursor: pointer;
    transition: color var(--motion) ease-out;
  }

  .toggle:hover {
    color: var(--mu);
  }

  .title {
    flex: 1 1 auto;
  }

  .chevron {
    display: inline-flex;
    transition: transform var(--motion) ease-out;
  }

  .chevron[data-open="false"] {
    transform: rotate(-90deg);
  }

  .content {
    display: flex;
    flex-direction: column;
    gap: 0;
  }
</style>
