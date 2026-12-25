<script lang="ts">
import Icon from "./Icon.svelte";
import IconButton from "./IconButton.svelte";
import { type IconGlyph, X } from "./icons";

interface Props {
  glyph: IconGlyph;
  label: string;
  removeLabel: string;
  disabled?: boolean;
  onremove: () => void;
}

let { glyph, label, removeLabel, disabled = false, onremove }: Props = $props();
</script>

<span class="chip">
  <Icon {glyph} size={13} tone="mu" />
  <span class="label" title={label}>{label}</span>
  <IconButton glyph={X} label={removeLabel} size="sm" glyphSize={12} {disabled} onclick={onremove} />
</span>

<style>
  .chip {
    height: var(--space-28);
    max-width: 100%;
    padding: 0 var(--space-2) 0 var(--space-8);
    border-radius: var(--r-sm);
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: var(--space-6);
    background: var(--chip);
  }

  .label {
    min-width: 0;
    overflow: hidden;
    color: var(--tx);
    font-size: var(--fs-12);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
