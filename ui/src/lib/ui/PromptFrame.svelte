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

  .frame:has(:global([role="dialog"])) {
    --resting-caret: inline-block;
  }

  .foot {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-6) var(--space-8) var(--space-8);
  }

  .choices {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .end {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
</style>
