<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  announcement?: string;
  lead: string;
  detail?: string;
  actions?: Snippet;
  tone?: "warn" | "info" | "err";
  wrap?: boolean;
}

let { announcement, lead, detail, actions, tone = "warn", wrap = false }: Props = $props();
</script>

<div class="banner" class:wrap data-tone={tone}>
  {#if announcement}
    <span class="announcement" role="alert">{announcement}</span>
  {/if}
  <span class="text"><span class="lead" aria-hidden={lead === announcement ? "true" : undefined}>{lead}</span>{#if detail}{" "}<span class="detail">{detail}</span>{/if}</span>
  {#if actions}
    <span class="actions">{@render actions()}</span>
  {/if}
</div>

<style>
  .banner {
    height: 40px;
    padding: 0 10px 0 16px;
    display: flex;
    align-items: center;
    gap: 12px;
    flex-shrink: 0;
    border-bottom: 1px solid var(--warn-line);
    background: var(--warn-wash);
  }

  .banner[data-tone="info"] {
    border-bottom-color: var(--info-line);
    background: var(--info-wash);
  }

  .banner[data-tone="err"] {
    border-bottom-color: var(--err-line);
    background: var(--err-wash);
  }

  .announcement {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .banner.wrap {
    height: auto;
    min-height: 40px;
    padding-block: 6px;
    flex-wrap: wrap;
  }

  .text {
    flex: 1 1 auto;
    min-width: 0;
    font-size: 12.5px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .banner.wrap .text {
    flex: 1 1 280px;
    white-space: normal;
    overflow: visible;
    text-overflow: clip;
    overflow-wrap: anywhere;
  }

  .lead {
    color: var(--fg);
    font-weight: 500;
  }

  .detail {
    color: var(--mu);
  }

  .actions {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
  }
</style>
