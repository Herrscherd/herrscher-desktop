<script lang="ts">
import Badge from "./Badge.svelte";
import Icon from "./Icon.svelte";
import { ChevronRight } from "./icons";
import Text from "./Text.svelte";

interface Props {
  initials?: string | undefined;
  project: string;
  title: string;
  quiet?: boolean;
}

let { initials, project, title, quiet = false }: Props = $props();
</script>

<div class="crumb">
  <span class="project" data-collapse-at="3">
    {#if initials !== undefined}
      <Badge text={initials} />
    {/if}
    <Text tone={quiet ? "di" : "mu"} size={quiet ? "sm" : "base"} truncate title={project}>{project}</Text>
  </span>
  <span class="chevron" data-collapse-at="3">
    <Icon glyph={ChevronRight} size={quiet ? 12 : 14} tone="di" />
  </span>
  <span class="task" data-fit-title>
    <Text tone="fg" weight={500} truncate title={title}>{title}</Text>
  </span>
</div>

<style>
  .crumb {
    flex: 0 1 auto;
    min-width: 0;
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
    min-width: 48px;
    overflow: hidden;
  }

  .chevron {
    display: inline-flex;
  }
</style>
