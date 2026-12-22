<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  onsubmit: () => void;
  children: Snippet;
}

let { onsubmit, children }: Props = $props();

function submit(event: SubmitEvent) {
  event.preventDefault();
  onsubmit();
}
</script>

<form class="form" onsubmit={submit}>
  {@render children()}
</form>

<style>
  .form {
    display: contents;
  }
</style>
