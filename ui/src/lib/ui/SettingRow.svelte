<script lang="ts">
import type { Snippet } from "svelte";
import Stack from "./Stack.svelte";
import Text from "./Text.svelte";

interface Props {
  title: string;
  description?: string | undefined;
  figure?: string | undefined;
  figureMono?: boolean;
  problem?: string | undefined;
  problemId?: string;
  control?: Snippet;
  divided?: boolean;
  titleCode?: boolean;
  wrap?: boolean;
}

let { title, description, figure, figureMono = false, problem, problemId, control, divided = false, titleCode = false, wrap = false }: Props = $props();
const figureStart = $derived(figure === undefined || description === undefined ? -1 : description.indexOf(figure));
</script>

<div class="host" class:wrap>
  <Stack
    direction="row"
    align="center"
    {wrap}
    gapCss={wrap ? "var(--space-8) var(--space-24)" : "var(--space-24)"}
    paddingCss="var(--space-10) var(--space-14)"
    minHeight="var(--size-50)"
    {divided}
  >
    {#snippet children()}
      <div class="text">
        {#if titleCode}
          <Text as="span" size="sm" mono weight={500} tone="fg">{title}</Text>
        {:else}
          <Text weight={500} tone="fg">{title}</Text>
        {/if}
        {#if description}
          <span class="description">{#if figure !== undefined && figureStart >= 0}{description.slice(0, figureStart)}<span class="figure" class:mono={figureMono}>{figure}</span>{description.slice(figureStart + figure.length)}{:else}{description}{/if}</span>
        {/if}
        <span class="problem" id={problemId} role="alert">{problem ?? ""}</span>
      </div>
      {#if control}
        <div class="control">{@render control()}</div>
      {/if}
    {/snippet}
  </Stack>
</div>

<style>
  .text {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .description {
    margin-top: var(--space-1);
    font-size: var(--fs-12);
    line-height: 1.45;
    color: var(--di);
  }

  .figure {
    font-variant-numeric: tabular-nums;
  }

  .figure.mono {
    font-family: var(--mono);
    font-variant-numeric: normal;
    font-size: var(--fs-11-5);
  }

  .problem {
    font-size: var(--fs-12);
    line-height: 1.45;
    overflow-wrap: anywhere;
    color: var(--err);
  }

  .problem:empty {
    display: none;
  }

  .control {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--space-8);
  }

  .host.wrap {
    container-type: inline-size;
  }

  .host.wrap .text {
    flex-basis: 220px;
  }

  .host.wrap .control {
    flex-wrap: wrap;
    max-width: 100%;
  }

  @container (max-width: 520px) {
    .host.wrap .text,
    .host.wrap .control {
      flex-basis: 100%;
    }
  }
</style>
