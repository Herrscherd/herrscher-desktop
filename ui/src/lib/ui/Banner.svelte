<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  announcement?: string;
  icon?: IconGlyph;
  lead: string;
  detail?: string;
  actions?: Snippet;
  tone?: "warn" | "info" | "err";
  wrap?: boolean;
  fid?: string;
}

let { announcement, icon, lead, detail, actions, tone = "warn", wrap = false, fid }: Props = $props();
</script>

<div class="banner" class:wrap data-tone={tone} data-fid={fid}>
  {#if announcement}
    <span class="announcement" role="alert">{announcement}</span>
  {/if}
  {#if icon}
    <Icon glyph={icon} size={14} {tone} />
  {/if}
  <span class="text"><span class="lead" aria-hidden={lead === announcement ? "true" : undefined}>{lead}</span>{#if detail}{" "}<span class="detail">{detail}</span>{/if}</span>
  {#if actions}
    <span class="actions">{@render actions()}</span>
  {/if}
</div>

<style>
  .banner {
    height: 40px;
    padding: 0 var(--space-10) 0 var(--space-16);
    display: flex;
    align-items: center;
    gap: var(--space-12);
    flex-shrink: 0;
    border-bottom: 1px solid var(--warn-line);
    background: var(--warn-wash);
    color: var(--tx);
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
    flex-wrap: wrap;
  }

  .text {
    flex: 1 1 auto;
    min-width: 0;
    font-size: var(--fs-12-5);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .banner.wrap .text {
    margin-block: var(--space-6);
    flex: 1 1 14em;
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
    gap: var(--space-12);
  }

  .banner.wrap .actions {
    margin-block: var(--space-6);
    margin-inline-start: auto;
  }

  @media (max-width: 560px) {
    .banner.wrap {
      row-gap: 0;
    }
  }
</style>
