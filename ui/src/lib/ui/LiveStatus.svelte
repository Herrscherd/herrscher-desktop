<script lang="ts">
import Text from "./Text.svelte";
import type { Tone } from "./tone";

interface Props {
  message: string;
  tone?: Tone;
}

let { message, tone = "tx" }: Props = $props();
</script>

<div class="status" class:filled={message !== ""} role="status" aria-live="polite">
  {#if message !== ""}
    <Text size="xs" {tone}>{message}</Text>
  {/if}
</div>

<style>
  .status {
    padding: 0 10px;
  }

  .status.filled {
    padding: 4px 10px 6px;
  }
</style>
