<script lang="ts">
export type PortraitSize = 14 | 16 | 18 | 20 | 22 | 26 | 28 | 32 | 64 | 152;

interface Props {
  letter: string;
  size: PortraitSize;
  fill?: string | undefined;
  image?: string | null;
  crisp?: boolean;
  letterSize?: "medium" | "large" | undefined;
  title?: string | undefined;
}

let { letter, size, fill = undefined, image = null, crisp = false, letterSize = undefined, title = undefined }: Props = $props();
</script>

{#if image !== null}
  <img class="portrait" class:crisp src={image} width={size} height={size} alt="" {title} />
{:else}
  <span class="portrait letter" class:filled={fill !== undefined} data-letter={letterSize} data-size={size} style:width={`${size}px`} style:height={`${size}px`} style:background={fill} {title} aria-hidden="true">{letter}</span>
{/if}

<style>
  .portrait {
    display: block;
    flex: none;
    border-radius: 50%;
    object-fit: cover;
  }

  .portrait.crisp {
    image-rendering: pixelated;
  }

  .portrait.letter {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font: 600 var(--fs-9-5) / 1.45 var(--font);
    color: var(--tx);
    background: var(--tile);
    box-shadow: inset 0 0 0 1px var(--line2);
  }

  .portrait.letter.filled {
    color: var(--swatch-ink);
    box-shadow: none;
  }

  .portrait.letter[data-letter="large"] {
    font-size: var(--fs-12);
  }

  .portrait.letter[data-size="14"] {
    font-size: var(--fs-6);
  }

  .portrait.letter[data-size="18"] {
    font-size: var(--fs-8);
  }

  .portrait.letter[data-letter="medium"] {
    font-size: var(--fs-10);
  }

  .portrait.letter[data-size="32"] {
    font-size: var(--fs-13);
  }

  .portrait.letter[data-size="64"] {
    font-size: var(--fs-24);
  }

  .portrait.letter[data-size="152"] {
    font-size: var(--portrait-letter);
  }
</style>
