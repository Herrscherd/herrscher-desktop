<script lang="ts">
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  glyph: IconGlyph;
}

let { glyph }: Props = $props();
</script>

<span class="avatar" aria-hidden="true"><Icon {glyph} size={10} /></span>

<style>
  .avatar {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    color: var(--mu);
    background: var(--avatar);
    box-shadow: inset 0 0 0 1px var(--avatar-edge);
  }
</style>
