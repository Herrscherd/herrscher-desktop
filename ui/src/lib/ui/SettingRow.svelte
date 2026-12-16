<script lang="ts">
import type { Snippet } from "svelte";
import Stack from "./Stack.svelte";
import Text from "./Text.svelte";

interface TitleAction {
  label: string;
  expanded: boolean;
  controls?: string | undefined;
  onclick: () => void;
}

interface Props {
  title: string;
  titleAction?: TitleAction | undefined;
  description?: string;
  control?: Snippet;
  divided?: boolean;
  titleCode?: boolean;
  wrap?: boolean;
}

let {
  title,
  titleAction = undefined,
  description,
  control,
  divided = false,
  titleCode = false,
  wrap = false,
}: Props = $props();
</script>

<div class="host" class:wrap>
  <Stack
    direction="row"
    align="center"
    {wrap}
    gapCss={wrap ? "8px 24px" : "24px"}
    paddingCss={wrap ? "10px 0" : "10px 14px"}
    minHeight={50}
    {divided}
  >
    {#snippet children()}
      <div class="text">
        {#if titleCode}
          <Text as="span" size="sm" mono weight={500} tone="fg">{title}</Text>
        {:else if titleAction}
          <button
            type="button"
            class="title-action"
            aria-label={titleAction.label}
            aria-expanded={titleAction.expanded}
            aria-controls={titleAction.controls}
            onclick={titleAction.onclick}
          >
            <Text weight={500} tone="fg">{title}</Text>
          </button>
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
    margin-top: 1px;
    font-size: 12px;
    line-height: 1.45;
    color: var(--di);
  }

  .title-action {
    align-self: flex-start;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }

  .title-action:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
    border-radius: 2px;
  }

  .control {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .host.wrap {
    container-type: inline-size;
  }

  .host.wrap .text {
    flex-basis: 220px;
  }

  .host.wrap .control {
    max-width: 100%;
  }

  @container (max-width: 520px) {
    .host.wrap .text,
    .host.wrap .control {
      flex-basis: 100%;
    }
  }
</style>
