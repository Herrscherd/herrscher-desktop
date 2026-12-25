<script lang="ts">
import type { Snippet } from "svelte";
import DisclosureChevron from "./DisclosureChevron.svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  title: string;
  label?: string | undefined;
  open?: boolean;
  variant?: "section" | "row";
  count?: string | undefined;
  spaced?: boolean;
  icon?: Snippet;
  children: Snippet;
}

let { fid = undefined, title, label = undefined, open = $bindable(true), variant = "section", count = undefined, spaced = false, icon = undefined, children }: Props = $props();
const id = $props.id();
</script>

<section class="section">
  <button
    class="toggle"
    class:spaced
    class:row={variant === "row"}
    type="button"
    data-fid={fid}
    aria-label={label}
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
    {#if icon === undefined || variant === "row"}
      <span class="fold"><DisclosureChevron {open} size={variant === "row" ? 13 : 12} /></span>
    {/if}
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
    padding: var(--space-8) var(--space-14) var(--space-3);
    border: 0;
    display: flex;
    align-items: center;
    gap: var(--space-5);
    background: none;
    color: var(--di);
    font: 500 var(--fs-11) / 1.45 var(--font);
    text-align: left;
    cursor: pointer;
    transition: color var(--motion) ease-out;
  }

  .toggle.spaced {
    padding-top: var(--space-12);
  }

  .toggle:hover {
    color: var(--mu);
  }

  .icon {
    display: inline-flex;
  }

  .title {
    flex: 1 1 auto;
  }

  .toggle.row {
    height: 30px;
    padding: 0 var(--space-8);
    border-radius: 6px;
    gap: var(--space-8);
    color: var(--tx);
    font: 400 var(--fs-13) / 1.45 var(--font);
  }

  .toggle.row:hover {
    background: var(--hover);
  }

  .toggle.row .fold {
    display: inline-flex;
    color: var(--di);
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
    font-size: var(--fs-12-5);
    line-height: 1.25;
  }

  .count {
    flex-shrink: 0;
    color: var(--di);
    font-size: var(--fs-11);
    font-variant-numeric: tabular-nums;
  }

  .content {
    display: flex;
    flex-direction: column;
    gap: 0;
  }
</style>
