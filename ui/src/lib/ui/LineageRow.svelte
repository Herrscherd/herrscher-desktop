<script lang="ts">
import { indentPixels } from "../../model/indent";
import SpeakerAvatar from "./SpeakerAvatar.svelte";

interface Props {
  name: string;
  detail: string;
  trailing: string;
  stateLabel?: string;
  letter: string;
  fill: string;
  mark?: string | null;
  tone: "info" | "warn" | "idle";
  branch?: { depth: number; last: boolean } | undefined;
  active?: boolean;
  onclick: () => void;
}

let {
  name,
  detail,
  trailing,
  stateLabel = "",
  letter,
  fill,
  mark = null,
  tone,
  branch = undefined,
  active = false,
  onclick,
}: Props = $props();
</script>

<button
  type="button"
  class="row"
  class:active
  class:branch={branch !== undefined}
  class:last={branch?.last}
  aria-current={active ? "true" : undefined}
  style:--row-indent={branch === undefined ? undefined : `${indentPixels(branch.depth)}px`}
  {onclick}
>
  <span class="avatar">
    <SpeakerAvatar {letter} {fill} {mark} size={20} letterSize="var(--fs-8)" />
    <span class="dot" data-tone={tone}></span>
  </span>
  <span class="text">
    <span class="name" title={name}>{name}</span>
    {#if detail !== ""}<span class="detail" title={detail}>{detail}</span>{/if}
  </span>
  {#if trailing !== ""}<span class="trailing">{trailing}</span>{/if}
  {#if stateLabel !== ""}<span class="spoken">{stateLabel}</span>{/if}
</button>

<style>
  .row {
    position: relative;
    display: flex;
    align-items: center;
    flex: none;
    gap: var(--space-8);
    width: 100%;
    height: var(--space-40);
    padding: 0 var(--space-8);
    border: 0;
    border-radius: var(--space-6);
    background: none;
    color: var(--lbl);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: background-color var(--motion) ease-out;
  }

  .row:hover {
    background: var(--hover);
  }

  .row.active {
    background: var(--active);
    color: var(--fg);
  }

  .row.active:hover {
    background: var(--active-hover);
  }

  .row.branch {
    --row-hang: calc(var(--space-28) + var(--row-indent));
    width: calc(100% - var(--row-hang));
    margin-left: var(--row-hang);
  }

  .row.branch::before {
    content: "";
    position: absolute;
    left: calc(-1 * var(--space-10));
    top: 0;
    bottom: 0;
    border-left: 1.5px solid var(--avatar-edge);
  }

  .row.branch::after {
    content: "";
    position: absolute;
    left: calc(-1 * var(--space-10));
    top: var(--space-20);
    width: var(--space-14);
    border-top: 1.5px solid var(--avatar-edge);
  }

  .row.branch.last::before {
    bottom: auto;
    height: var(--space-20);
  }

  .row.branch.last::after {
    top: var(--space-10);
    height: var(--space-10);
    border: 0 solid var(--avatar-edge);
    border-left-width: 1.5px;
    border-bottom-width: 1.5px;
    border-bottom-left-radius: var(--r-sm);
  }

  .avatar {
    position: relative;
    display: inline-flex;
    flex: none;
  }

  .dot {
    position: absolute;
    right: calc(-1 * var(--space-2));
    bottom: calc(-1 * var(--space-2));
    width: var(--space-8);
    height: var(--space-8);
    border-radius: 50%;
    background: var(--idle);
    box-shadow: 0 0 0 2px var(--side);
  }

  .dot[data-tone="info"] {
    background: var(--info);
  }

  .dot[data-tone="warn"] {
    background: var(--warn);
  }

  .text {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
    line-height: 1.25;
  }

  .name,
  .detail {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .name {
    font-size: var(--fs-12-5);
  }

  .detail,
  .trailing {
    color: var(--di);
    font-size: var(--fs-11);
  }

  .trailing {
    flex: none;
    font-variant-numeric: tabular-nums;
  }

  .spoken {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
