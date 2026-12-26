<script lang="ts">
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  glyph: IconGlyph;
  label: string;
  aside: string;
  over: boolean;
}

let { glyph, label, aside, over }: Props = $props();
</script>

<div class="drop" class:over>
  <Icon {glyph} size={14} />
  <span class="label">{label}</span>
  <span class="aside">{aside}</span>
</div>

<style>
  .drop {
    min-height: 36px;
    padding: 0 var(--space-10);
    box-sizing: border-box;
    border: 1px dashed var(--frame-edge);
    border-radius: 8px;
    display: flex;
    align-items: center;
    gap: var(--space-8);
    font-size: var(--fs-12);
    color: var(--di);
    transition: background-color var(--motion) ease-out;
  }

  .drop.over {
    border-color: var(--pri);
    background: var(--hover);
  }

  .label {
    flex: 1 1 auto;
    min-width: 0;
  }

  .aside {
    flex: none;
    font-size: var(--fs-11);
  }
</style>
