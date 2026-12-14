<script lang="ts">
interface Props {
  glyph: string;
  px?: number | undefined;
}

let { glyph, px = undefined }: Props = $props();
</script>

<span
  class="avatar-glyph"
  class:tile={px === undefined}
  style:width={px === undefined ? undefined : `${px}px`}
  style:height={px === undefined ? undefined : `${px}px`}
  style:font-size={px === undefined ? undefined : `${px / 2}px`}
  aria-hidden="true"
>
  {glyph}
</span>

<style>
  .avatar-glyph {
    width: var(--avatar-render-size);
    height: var(--avatar-render-size);
    border-radius: 50%;
    background: var(--avatar-tile);
    color: var(--fg);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    overflow: hidden;
  }

  .avatar-glyph.tile {
    width: var(--avatar-tile-size);
    height: var(--avatar-tile-size);
    border-radius: var(--r-md);
    font-size: var(--avatar-glyph-size);
  }
</style>
