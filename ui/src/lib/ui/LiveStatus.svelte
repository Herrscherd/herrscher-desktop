<script lang="ts">
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";
import Text from "./Text.svelte";
import type { Tone } from "./tone";

interface Props {
  message: string;
  tone?: Tone;
  glyph?: IconGlyph;
  fieldInset?: boolean;
  spin?: boolean;
}

let { message, tone = "tx", glyph, fieldInset = false, spin = false }: Props = $props();
</script>

<div
  class="status"
  class:filled={message !== ""}
  class:field-inset={fieldInset}
  role="status"
  aria-live="polite"
>
  {#if message !== ""}
    {#if glyph !== undefined}
      <Icon {glyph} size={14} {tone} {spin} />
    {/if}
    <Text size="xs" {tone}>{message}</Text>
  {/if}
</div>

<style>
  .status {
    display: flex;
    align-items: center;
    gap: var(--space-8);
  }

  .status.filled {
    padding: var(--space-4) var(--space-10) var(--space-6);
  }

  .status.field-inset.filled {
    padding: var(--space-4) var(--field-inset) var(--space-6);
  }
</style>
