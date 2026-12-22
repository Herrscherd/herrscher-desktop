<script lang="ts">
import Icon from "./Icon.svelte";
import { Tag } from "./icons";

interface Props {
  tag: string;
  label: string;
  onclick?: (() => void) | undefined;
}

let { tag, label, onclick }: Props = $props();
</script>

<button type="button" class="tag" aria-label={label} title={label} disabled={onclick === undefined} {onclick}>
  <Icon glyph={Tag} size={10} />
  <span class="name">{tag}</span>
</button>

<style>
  .tag {
    height: 19px;
    padding: 0 var(--space-6);
    border: 0;
    border-radius: var(--r-xs);
    display: inline-flex;
    align-items: center;
    gap: var(--space-4);
    flex: none;
    max-width: 100%;
    font: inherit;
    font-size: var(--fs-11);
    font-weight: 500;
    white-space: nowrap;
    background: var(--chip);
    color: var(--mu);
    cursor: pointer;
  }

  .tag:disabled {
    cursor: default;
  }

  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .tag:hover:enabled {
    color: var(--tx);
    text-decoration: line-through;
  }
</style>
