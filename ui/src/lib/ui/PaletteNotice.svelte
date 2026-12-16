<script lang="ts">
import type { Tone } from "./tone";

interface Props {
  text: string;
  tone?: Extract<Tone, "tx" | "err">;
}

let { text, tone = "tx" }: Props = $props();
</script>

<p class="notice" data-tone={tone} aria-live="polite">{text}</p>

<style>
  .notice {
    margin: var(--space-6) 0 0;
    max-height: 160px;
    padding: var(--space-10) var(--space-10);
    border-top: 1px solid var(--line);
    overflow: auto;
    color: var(--mu);
    font-family: var(--mono);
    font-size: var(--fs-12);
    white-space: pre-wrap;
  }

  .notice[data-tone="err"] {
    color: var(--err-soft);
  }
</style>
