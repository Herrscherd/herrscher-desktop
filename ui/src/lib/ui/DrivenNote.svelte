<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import { MousePointerClick } from "./icons";

interface Props {
  text: string;
  children: Snippet;
}

let { text, children }: Props = $props();
</script>

<div class="note" role="status">
  <Icon glyph={MousePointerClick} size={13} />
  <span class="text" title={text}>{text}</span>
  {@render children()}
</div>

<style>
  .note {
    --ghost-ink: var(--pri-soft);
    height: var(--size-30);
    padding: 0 var(--space-12);
    box-sizing: border-box;
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--space-8);
    border-bottom: 1px solid var(--pri-line);
    background: var(--pri-wash);
    font-size: var(--fs-12);
    color: var(--pri-soft);
  }

  .text {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
