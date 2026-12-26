<script lang="ts">
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  label: string;
  glyph: IconGlyph;
  source: string;
  time: string;
  title: string;
  body: string;
  actions: readonly string[];
}

let { label, glyph, source, time, title, body, actions }: Props = $props();
</script>

<div class="notice" role="img" aria-label={label}>
  <span class="logo"><Icon {glyph} size={17} tone="tx" /></span>
  <div class="content">
    <div class="origin"><span>{source}</span><span>{time}</span></div>
    <div class="title">{title}</div>
    <div class="body">{body}</div>
    <div class="actions">
      {#each actions as action (action)}
        <span class="action">{action}</span>
      {/each}
    </div>
  </div>
</div>

<style>
  .notice {
    width: var(--size-356);
    max-width: 100%;
    padding: var(--space-12);
    box-sizing: border-box;
    border-radius: var(--space-12);
    display: flex;
    gap: var(--space-10);
    background: var(--desktop-notice);
    box-shadow: var(--desktop-notice-shadow);
  }

  .logo {
    width: var(--size-34);
    height: var(--size-34);
    border-radius: var(--space-9);
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--logo-well);
    box-shadow: inset 0 0 0 1px var(--line);
  }

  .content {
    flex: 1 1 auto;
    min-width: 0;
  }

  .origin {
    display: flex;
    justify-content: space-between;
    font-size: var(--fs-11-5);
    color: var(--mu);
  }

  .title {
    margin-top: var(--space-2);
    font-size: var(--fs-13);
    font-weight: 600;
    color: var(--fg);
  }

  .body {
    margin-top: var(--space-1);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--fs-12-5);
    color: var(--title);
  }

  .actions {
    margin-top: var(--space-9);
    display: flex;
    gap: var(--space-8);
  }

  .action {
    flex: 1 1 0;
    height: var(--space-24);
    padding: 0 var(--space-8);
    border-radius: var(--r-row);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: var(--fs-12);
    font-weight: 500;
    background: var(--desktop-notice-button);
    color: var(--fg);
  }
</style>
