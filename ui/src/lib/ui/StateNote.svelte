<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  icon: IconGlyph;
  place: "list" | "strip";
  fid?: string;
  children: Snippet;
}

let { icon, place, fid, children }: Props = $props();
</script>

<div class="note" data-place={place} data-fid={fid}><Icon glyph={icon} size={12} /><span class="text">{@render children()}</span></div>

<style>
  .note {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    flex: none;
    font-size: var(--fs-11);
  }

  .note[data-place="list"] {
    min-height: 28px;
    margin: var(--space-2) var(--space-8) var(--space-6);
    padding: 0 var(--space-8);
    border-radius: 7px;
    background: var(--warn-wash);
    color: var(--warn-soft);
  }

  .note[data-place="strip"] {
    min-height: 32px;
    padding: 0 var(--space-14);
    border-bottom: 1px solid var(--line);
    color: var(--di);
  }

  .text {
    flex: 1 1 auto;
    min-width: 0;
  }
</style>
