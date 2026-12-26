<script lang="ts">
interface Props {
  image: string | null;
  width: string;
  height: string;
}

let { image, width, height }: Props = $props();
</script>

<span class="thumbnail" style:width style:height>
  {#if image !== null}
    <img src={image} alt="" />
  {/if}
</span>

<style>
  .thumbnail {
    position: relative;
    display: block;
    flex: 0 1 auto;
    overflow: hidden;
    border-radius: 6px;
    background: var(--field-fill);
  }

  .thumbnail::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px var(--line2);
  }

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: left;
  }
</style>
