<script lang="ts">
import type { Snippet } from "svelte";
import Text from "./Text.svelte";

interface Props {
  title: string;
  description?: string;
  control?: Snippet;
  divided?: boolean;
  titleCode?: boolean;
  wrap?: boolean;
}

let { title, description, control, divided = false, titleCode = false, wrap = false }: Props = $props();
</script>

<div class="row" class:divided class:wrap>
  <div class="text">
    {#if titleCode}
      <Text as="span" size="sm" mono weight={500} tone="fg">{title}</Text>
    {:else}
      <Text weight={500} tone="fg">{title}</Text>
    {/if}
    {#if description}
      <span class="description">{description}</span>
    {/if}
  </div>
  {#if control}
    <div class="control">{@render control()}</div>
  {/if}
</div>

<style>
  .row {
    min-height: 50px;
    padding: 10px 14px;
    display: flex;
    align-items: center;
    gap: 24px;
  }

  .row.divided {
    border-top: 1px solid var(--line);
  }

  .text {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .description {
    margin-top: 1px;
    font-size: 12px;
    line-height: 1.45;
    color: var(--di);
  }

  .control {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .row.wrap {
    padding: 10px 0;
    flex-wrap: wrap;
    gap: 8px 24px;
    container-type: inline-size;
  }

  .row.wrap .text {
    flex-basis: 220px;
  }

  .row.wrap .control {
    max-width: 100%;
  }

  @container (max-width: 520px) {
    .row.wrap .text,
    .row.wrap .control {
      flex-basis: 100%;
    }
  }
</style>
