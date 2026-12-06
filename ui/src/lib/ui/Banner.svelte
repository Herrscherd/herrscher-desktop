<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  announcement?: string;
  lead: string;
  detail?: string;
  actions?: Snippet;
}

let { announcement, lead, detail, actions }: Props = $props();
</script>

<div class="banner">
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
    border-bottom: 1px solid rgba(251, 191, 36, 0.22);
    background: rgba(251, 191, 36, 0.06);
  }

  .announcement {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .text {
    flex: 1 1 auto;
    min-width: 0;
    font-size: 12.5px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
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
