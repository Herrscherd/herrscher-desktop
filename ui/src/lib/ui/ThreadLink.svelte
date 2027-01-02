<script lang="ts">
import type { Snippet } from "svelte";
import { indentPixels } from "../../model/indent";
import type { Fidable } from "./fid";
import Icon from "./Icon.svelte";
import { Hash, type IconGlyph } from "./icons";

interface Props extends Fidable {
  label: string;
  active?: boolean;
  glyph?: IconGlyph;
  color?: string | undefined;
  branch?: { depth: number; last: boolean } | undefined;
  trailing?: Snippet | undefined;
  blocked?: string | undefined;
  onclick?: (() => void) | undefined;
}

let {
  label,
  active = false,
  glyph = Hash,
  color = undefined,
  branch = undefined,
  trailing = undefined,
  blocked = undefined,
  onclick = undefined,
  fid = undefined,
}: Props = $props();
</script>

<svelte:element
  this={onclick === undefined ? "div" : "button"}
  class="thread"
  class:still={onclick === undefined}
  class:active
  class:branch={branch !== undefined}
  class:last={branch?.last}
  type={onclick === undefined ? undefined : "button"}
  role={onclick === undefined ? undefined : "button"}
  aria-current={active ? "true" : undefined}
  data-fid={fid}
  style:--thread-indent={branch === undefined ? undefined : `${indentPixels(branch.depth)}px`}
  disabled={onclick !== undefined && blocked !== undefined ? true : undefined}
  title={blocked}
  {onclick}
>
  <span class="glyph" style:color>
    <Icon {glyph} size={branch === undefined ? 15 : 13} strokeWidth={2} />
  </span>
  <span class="label">{label}</span>
  {#if trailing !== undefined}
    <span class="trailing">{@render trailing()}</span>
  {/if}
</svelte:element>

<style>
  .thread {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-8);
    width: 100%;
    height: 30px;
    padding: 0 var(--space-8);
    border: 0;
    border-radius: 6px;
    background: none;
    color: var(--mu);
    font: inherit;
    font-size: var(--fs-13);
    text-align: left;
    cursor: pointer;
    transition: background-color var(--motion) ease-out;
  }

  .thread:hover {
    background: var(--hover);
  }

  .thread.still,
  .thread:disabled {
    cursor: default;
  }

  .thread.still:hover,
  .thread:disabled:hover {
    background: none;
  }

  .thread.active {
    background: var(--active);
    color: var(--fg);
  }

  .thread.active:hover {
    background: var(--active-hover);
  }

  .thread.active:disabled:hover {
    background: var(--active);
  }

  .thread.branch {
    --thread-hang: 13px;
    width: calc(100% - var(--thread-hang) - var(--thread-indent));
    height: 28px;
    margin-left: calc(var(--thread-hang) + var(--thread-indent));
    font-size: var(--fs-12-5);
  }

  .thread.branch::before {
    content: "";
    position: absolute;
    left: -13px;
    top: 0;
    bottom: 0;
    width: 0;
    border-left: 1.5px solid var(--avatar-edge);
  }

  .thread.branch::after {
    content: "";
    position: absolute;
    left: -13px;
    top: 13px;
    width: 9px;
    border-top: 1.5px solid var(--avatar-edge);
  }

  .thread.branch.last::before {
    bottom: auto;
    height: 14px;
  }

  .thread.branch.last::after {
    top: 4px;
    width: 9px;
    height: 10px;
    border: 0 solid var(--avatar-edge);
    border-left-width: 1.5px;
    border-bottom-width: 1.5px;
    border-bottom-left-radius: 6px;
  }

  .glyph {
    display: inline-flex;
    flex: none;
  }

  .label {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .trailing {
    display: inline-flex;
    align-items: center;
    flex: none;
    font-size: var(--fs-11);
    color: var(--di);
  }
</style>
