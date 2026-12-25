<script lang="ts">
import Icon from "./Icon.svelte";
import { ChevronsUpDown } from "./icons";
import SpeakerAvatar from "./SpeakerAvatar.svelte";

interface Props {
  name: string;
  detail: string;
  letter: string;
  fill: string;
  label: string;
  expanded: boolean;
  controls: string;
  onclick: () => void;
}

let { name, detail, letter, fill, label, expanded, controls, onclick }: Props = $props();
</script>

<button class="account" type="button" title={label} aria-haspopup="dialog" aria-expanded={expanded} aria-controls={controls} {onclick}>
  {#if letter !== ""}
    <SpeakerAvatar {letter} {fill} size={20} />
  {/if}
  <span class="lines">
    {#if name !== ""}
      <span class="name">{name}</span>
    {/if}
    <span class="detail">{detail}</span>
  </span>
  <Icon glyph={ChevronsUpDown} size={13} tone="di" />
</button>

<style>
  .account {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    max-width: 100%;
    height: 36px;
    padding: 0 var(--space-6);
    border: 0;
    border-radius: 8px;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: background-color var(--motion) ease-out;
  }

  .account:hover,
  .account[aria-expanded="true"] {
    background: var(--hover);
  }

  .lines {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
    line-height: 1.2;
  }

  .name,
  .detail {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .name {
    color: var(--fg);
    font-size: var(--fs-12-5);
    font-weight: 500;
  }

  .detail {
    color: var(--di);
    font-size: var(--fs-11);
    font-variant-numeric: tabular-nums;
  }
</style>
