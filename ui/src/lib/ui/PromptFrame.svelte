<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  body: Snippet;
  foot: Snippet;
  end: Snippet;
}

let { body, foot, end }: Props = $props();
</script>

<div class="frame">
  <div class="body">{@render body()}</div>
  <div class="foot">
    <div class="choices">{@render foot()}</div>
    <div class="end">{@render end()}</div>
  </div>
</div>

<style>
  .frame {
    border-radius: 14px;
    background: var(--card);
    box-shadow:
      inset 0 0 0 1px var(--frame-edge),
      0 0 0 3px var(--frame-ring),
      var(--shadow);
  }

  .foot {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 6px 8px 8px;
  }

  .choices {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px;
  }

  .end {
    flex: none;
    display: flex;
    align-items: center;
    gap: 2px;
  }
</style>
