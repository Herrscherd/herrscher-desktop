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
    margin: 6px 0 0;
    max-height: 160px;
    padding: 10px 10px;
    border-top: 1px solid var(--line);
    overflow: auto;
    color: var(--mu);
    font-family: var(--mono);
    font-size: 12px;
    white-space: pre-wrap;
  }

  .notice[data-tone="err"] {
    color: var(--err-soft);
  }
</style>
