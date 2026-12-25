<script lang="ts">
import SpeakerAvatar from "./SpeakerAvatar.svelte";

interface Props {
  label: string;
  name: string;
  letter: string;
  fill: string;
  ink: string;
  mark?: string | null;
  text: string;
}

let { label, name, letter, fill, ink, mark = null, text }: Props = $props();
</script>

<div class="quote" role="note" aria-label={label}>
  <SpeakerAvatar {letter} {fill} {mark} size={14} />
  <span class="name" style:color={ink}>{name}</span>
  <span class="text">{text}</span>
</div>

<style>
  .quote {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding-left: var(--space-1);
    margin: 0 0 var(--space-2) var(--space-44);
    color: var(--di);
    font-size: var(--fs-11-5);
  }

  .quote::before {
    content: "";
    position: absolute;
    top: 7px;
    left: -29px;
    width: 24px;
    height: 9px;
    border: 0 solid var(--avatar-edge);
    border-top-width: 1.5px;
    border-left-width: 1.5px;
    border-top-left-radius: 6px;
  }

  .name {
    flex: none;
  }

  .text {
    max-width: 300px;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
