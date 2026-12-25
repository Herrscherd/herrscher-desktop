<script lang="ts">
interface Props {
  image: string;
  crisp: boolean;
  alt: string;
  number: number;
  chosen: boolean;
  onpick: () => void;
}

let { image, crisp, alt, number, chosen, onpick }: Props = $props();
</script>

<button class="choice" class:chosen type="button" aria-pressed={chosen} onclick={onpick}>
  <img class:crisp src={image} {alt} />
  <span class="number" aria-hidden="true">{number}</span>
</button>

<style>
  .choice {
    position: relative;
    width: 64px;
    height: 64px;
    flex: none;
    padding: 0;
    border: 0;
    border-radius: 10px;
    overflow: hidden;
    font: inherit;
    background: none;
    box-shadow: inset 0 0 0 1px var(--line2);
    cursor: pointer;
    transition: box-shadow var(--motion) ease-out;
  }

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  img.crisp {
    image-rendering: pixelated;
  }

  .choice:hover {
    box-shadow: 0 0 0 1px var(--line3);
  }

  .choice.chosen {
    box-shadow:
      0 0 0 2px var(--bg),
      0 0 0 4px var(--pri);
  }

  .number {
    position: absolute;
    left: 4px;
    bottom: 4px;
    height: 15px;
    padding: 0 var(--space-4);
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    font-size: var(--fs-10);
    font-variant-numeric: tabular-nums;
    line-height: var(--lh-15);
    color: var(--on-image);
    background: var(--image-scrim);
  }

  .choice:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 5px;
  }
</style>
