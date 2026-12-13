<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  body: Snippet;
  foot: Snippet;
}

let { body, foot }: Props = $props();
</script>

<div class="frame">
  <div class="body">{@render body()}</div>
  <div class="foot">{@render foot()}</div>
</div>

<style>
  .frame {
    border-radius: 14px;
    background: var(--card);
    box-shadow:
      inset 0 0 0 1px rgba(255, 255, 255, 0.16),
      0 0 0 3px rgba(77, 101, 242, 0.12),
      0 6px 24px rgba(0, 0, 0, 0.4);
  }

  .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px;
    padding: 6px 8px 8px;
  }
</style>
