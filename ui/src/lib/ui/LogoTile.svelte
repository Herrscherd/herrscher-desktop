<script lang="ts">
interface Props {
  svg: string | undefined;
  box: 26 | 30;
  glyph: 14 | 16;
}

let { svg, box, glyph }: Props = $props();
</script>

<span class="logo-tile" style:width="{box}px" style:height="{box}px" aria-hidden="true">
  {#if svg !== undefined}
    <span class="logo" style:width="{glyph}px" style:height="{glyph}px">{@html svg}</span>
  {/if}
</span>

<style>
  .logo-tile {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    border-radius: 7px;
    background: #0c0c0c;
    box-shadow: inset 0 0 0 1px var(--line);
  }

  .logo {
    display: inline-flex;
    line-height: 0;
  }
</style>
