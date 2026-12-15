<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  head?: boolean;
  indentCss: string;
  lead: Snippet;
  plan: Snippet;
  quota: Snippet;
  trail: Snippet;
}

let { head = false, indentCss, lead, plan, quota, trail }: Props = $props();
</script>

<div class="frame" class:head style:--fold-indent={indentCss}>
  <div class="row">
    <div class="lead">{@render lead()}</div>
    <div class="meta">
      <div class="plan">{@render plan()}</div>
      <div class="quota">{@render quota()}</div>
    </div>
    <div class="trail">{@render trail()}</div>
  </div>
</div>

<style>
  .frame {
    container-type: inline-size;
    min-width: 0;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 14px;
    border-top: 1px solid var(--line);
  }

  .head .row {
    gap: 0;
    padding: 6px 14px;
    background: var(--foot);
  }

  .lead,
  .meta,
  .trail {
    display: contents;
  }

  .plan {
    flex: 0 0 110px;
    display: flex;
  }

  .quota {
    flex: 0 0 120px;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  @container (max-width: 517px) {
    .row {
      flex-wrap: wrap;
      row-gap: 2px;
    }

    .meta {
      display: flex;
      flex: 1 1 100%;
      flex-wrap: wrap;
      align-items: center;
      box-sizing: border-box;
      column-gap: 12px;
      row-gap: 4px;
      order: 1;
      padding-inline-start: var(--fold-indent);
    }

    .plan {
      flex: 0 1 auto;
    }

    .quota {
      flex: 0 1 120px;
      min-width: 0;
    }
  }
</style>
