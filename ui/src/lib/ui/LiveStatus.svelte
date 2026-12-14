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
    gap: 8px;
  }

  .status.filled {
    padding: 4px 10px 6px;
  }

  .status.field-inset.filled {
    padding: 4px var(--field-inset) 6px;
  }
</style>
