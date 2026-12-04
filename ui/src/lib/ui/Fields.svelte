<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  title: string;
  children: Snippet;
}

let { title, children }: Props = $props();
</script>

<section class="fields">
  <h3 class="title">{title}</h3>
  <dl class="list">{@render children()}</dl>
</section>

<style>
  .fields {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .title {
    margin: 0;
    font-size: 11px;
    font-weight: 500;
    color: var(--di);
  }

  .list {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
</style>
