<script lang="ts">
import Badge from "./Badge.svelte";
import Icon from "./Icon.svelte";
import { ChevronRight } from "./icons";
import Text from "./Text.svelte";

interface Props {
  initials: string;
  project: string;
  title: string;
}

let { initials, project, title }: Props = $props();
</script>

<div class="crumb">
  <span class="project">
    <Badge text={initials} />
    <Text tone="mu" truncate title={project}>{project}</Text>
  </span>
  <span class="chevron">
    <Icon glyph={ChevronRight} size={14} tone="di" />
  </span>
  <span class="task">
    <Text tone="fg" weight={500} truncate title={title}>{title}</Text>
  </span>
</div>

<style>
  .crumb {
    flex: 0 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .project {
    flex: 0 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .task {
    flex: 0 1 auto;
    min-width: 48px;
    overflow: hidden;
  }

  .chevron {
    display: inline-flex;
  }

  @container (max-width: 520px) {
    .project,
    .chevron {
      display: none;
    }
  }
</style>
