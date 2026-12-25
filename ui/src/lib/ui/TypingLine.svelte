<script lang="ts">
import Icon from "./Icon.svelte";
import { LoaderCircle } from "./icons";
import SpeakerAvatar from "./SpeakerAvatar.svelte";

interface Face {
  letter: string;
  fill: string;
  mark: string | null;
}

interface Props {
  faces?: Face[];
  dense?: boolean;
  text: string;
}

let { faces = [], dense = false, text }: Props = $props();

const trail = "…";
const phrase = $derived(text.endsWith(trail) ? text.slice(0, -trail.length) : text);
</script>

<div class="typing" class:dense role="status">
  {#if dense}<Icon glyph={LoaderCircle} size={12} spin />{/if}
  {#if faces.length > 0}
    <span class="faces">
      {#each faces as face, index (index)}
        <SpeakerAvatar letter={face.letter} fill={face.fill} mark={face.mark} size={16} />
      {/each}
    </span>
  {/if}
  <span class="text">{phrase}</span>
  {#if phrase !== text}<span class="trail">{trail}</span>{/if}
</div>

<style>
  .typing {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    flex: none;
    height: 30px;
    padding-left: var(--space-44);
    color: var(--di);
    font-size: var(--fs-12);
  }

  .typing.dense {
    height: 28px;
    color: var(--info);
  }

  .faces {
    display: inline-flex;
  }

  .text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .trail {
    letter-spacing: 2px;
  }
</style>
