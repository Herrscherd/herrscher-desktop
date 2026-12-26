<script lang="ts">
import Badge from "./Badge.svelte";
import Chip from "./Chip.svelte";
import Icon from "./Icon.svelte";
import { ChevronRight, Hash } from "./icons";
import Text from "./Text.svelte";

interface Props {
  initials?: string | undefined;
  project: string;
  title: string;
  leaf?: { name: string; kind: string; color: string | undefined; onback: () => void } | undefined;
}

let { initials, project, title, leaf = undefined }: Props = $props();
</script>

<div class="crumb">
  <span class="project" data-collapse-at="3">
    {#if initials !== undefined}
      <Badge text={initials} size={18} fontSize="var(--fs-8)" />
    {/if}
    <Text tone="di" size="sm" truncate title={project}>{project}</Text>
  </span>
  <span class="chevron" data-collapse-at="3">
    <Icon glyph={ChevronRight} size={12} />
  </span>
  {#if leaf === undefined}
    <span class="task" data-fit-title>
      <Text tone="fg" weight={500} truncate title={title}>{title}</Text>
    </span>
  {:else}
    <button type="button" class="back" data-collapse-at="3" {title} onclick={leaf.onback}>{title}</button>
    <span class="chevron" data-collapse-at="3"><Icon glyph={ChevronRight} size={13} /></span>
    <span class="hash" style:color={leaf.color}><Icon glyph={Hash} size={14} strokeWidth={2} /></span>
    <span class="task" data-fit-title>
      <Text tone="fg" weight={500} truncate title={leaf.name}>{leaf.name}</Text>
    </span>
    <span class="kind" data-collapse-at="2"><Chip size="xs">{leaf.kind}</Chip></span>
  {/if}
</div>

<style>
  .crumb {
    flex: 0 1 auto;
    min-width: var(--size-48);
    display: flex;
    align-items: center;
    gap: var(--space-8);
  }

  .project {
    flex: 0 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: var(--space-8);
  }

  .task {
    flex: 0 1 auto;
    min-width: var(--size-48);
    overflow: hidden;
  }

  .back {
    flex: 0 1 auto;
    min-width: 0;
    padding: 0;
    border: 0;
    overflow: hidden;
    background: none;
    color: var(--mu);
    font: inherit;
    font-size: var(--fs-12);
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
    transition: color var(--motion) ease-out;
  }

  .back:hover {
    color: var(--fg);
  }

  .hash {
    display: inline-flex;
    flex: none;
  }

  .kind {
    display: inline-flex;
    flex: none;
    margin-left: var(--space-2);
  }

  .chevron {
    display: inline-flex;
    color: var(--rail-add);
  }
</style>
