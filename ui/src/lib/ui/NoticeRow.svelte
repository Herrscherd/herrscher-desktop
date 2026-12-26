<script lang="ts">
import type { Snippet } from "svelte";
import NoticeTile from "./NoticeTile.svelte";
import type { NoticeLook } from "./noticeTone";

interface Props {
  title: string;
  look: NoticeLook;
  numeric?: boolean;
  unreadLabel?: string | undefined;
  onopen: () => void;
  body?: Snippet | undefined;
  actions?: Snippet | undefined;
  meta: Snippet;
}

let { title, look, numeric = false, unreadLabel, onopen, body, actions, meta }: Props = $props();
const uid = $props.id();
const unreadId = `${uid}-unread`;
</script>

<article class="row" aria-label={title}>
  {#if unreadLabel !== undefined}
    <span class="unread" id={unreadId} role="img" aria-label={unreadLabel}></span>
  {/if}
  <NoticeTile {...look} />
  <div class="column">
    <button
      type="button"
      class="title"
      class:numeric
      aria-describedby={unreadLabel === undefined ? undefined : unreadId}
      onclick={onopen}
    >
      {title}
    </button>
    {#if body !== undefined}
      <div class="body">{@render body()}</div>
    {/if}
    {#if actions !== undefined}
      <div class="actions">{@render actions()}</div>
    {/if}
    <div class="meta">{@render meta()}</div>
  </div>
</article>

<style>
  .row {
    position: relative;
    display: flex;
    gap: var(--space-10);
    padding: var(--space-10) var(--space-12) var(--space-10) var(--space-14);
    border-radius: var(--r-tile);
    transition: background-color var(--motion) ease-out;
  }

  .row:hover {
    background: var(--hover);
  }

  .unread {
    position: absolute;
    left: 5px;
    top: 17px;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--pri);
  }

  .column {
    flex: 1;
    min-width: 0;
  }

  .title {
    display: block;
    width: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    font: 500 var(--fs-12-5) / 1.35 var(--font);
    color: var(--fg);
    text-align: start;
    cursor: pointer;
  }

  .title.numeric {
    font-variant-numeric: tabular-nums;
  }

  .title::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: var(--r-tile);
  }

  .title:focus-visible {
    outline: none;
  }

  .title:focus-visible::after {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }

  .body {
    margin-top: var(--space-2);
    font-size: var(--fs-12);
    line-height: 1.45;
    color: var(--mu);
    overflow-wrap: anywhere;
  }

  .actions {
    position: relative;
    z-index: 1;
    display: flex;
    gap: var(--space-8);
    width: fit-content;
    margin-top: var(--space-8);
  }

  .meta {
    display: flex;
    align-items: center;
    gap: var(--space-5);
    margin-top: var(--space-5);
    font-size: var(--fs-11);
    line-height: 1.45;
    color: var(--di);
  }
</style>
