<script lang="ts">
import type { Snippet } from "svelte";
import { ChevronDown } from "./icons";

interface Props {
  title: string;
  open?: boolean;
  variant?: "section" | "row";
  count?: string | undefined;
  icon?: Snippet;
  children: Snippet;
}

let { title, open = $bindable(true), variant = "section", count = undefined, icon = undefined, children }: Props = $props();
const id = $props.id();
</script>

<section class="section">
  <button
    class="toggle"
    class:row={variant === "row"}
    type="button"
    aria-expanded={open}
    aria-controls={id}
    onclick={() => {
      open = !open;
    }}
  >
    {#if icon !== undefined}
      <span class="icon">{@render icon()}</span>
    {/if}
    <span class="title">{title}</span>
    {#if count !== undefined}
      <span class="count">{count}</span>
    {/if}
    <span class="chevron" data-open={open}>
      <ChevronDown size={variant === "row" ? 13 : 12} aria-hidden="true" />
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

  .toggle.row {
    height: 30px;
    padding: 0 8px;
    border-radius: 6px;
    gap: 8px;
    color: var(--di);
    font: 400 12.5px / 1.25 var(--font);
  }

  .toggle.row:hover {
    background: var(--hover);
  }

  .toggle.row .icon {
    display: inline-flex;
    width: 20px;
    justify-content: center;
    flex-shrink: 0;
    color: var(--mu);
  }

  .toggle.row .title {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: var(--lbl);
  }

  .count {
    flex-shrink: 0;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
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
