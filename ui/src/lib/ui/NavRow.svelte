<script lang="ts">
import type { Fidable } from "./fid";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";
import type { VerdictTone } from "./tone";
import VerdictDot from "./VerdictDot.svelte";

interface Props extends Fidable {
  label: string;
  count?: string;
  note?: string;
  glyph?: IconGlyph | undefined;
  glyphSize?: 12 | 14;
  tone?: "fg" | "mu" | "di";
  verdict?: VerdictTone | undefined;
  active?: boolean;
  nested?: boolean;
  strong?: boolean;
  mono?: boolean;
  expanded?: boolean | undefined;
  onclick: () => void;
}

let {
  label,
  count,
  note,
  glyph,
  glyphSize = 14,
  tone = "mu",
  verdict,
  active = false,
  nested = false,
  strong = false,
  mono = false,
  expanded,
  onclick,
  fid = undefined,
}: Props = $props();
</script>

<button
  class="nav-row"
  class:active
  class:nested
  type="button"
  aria-current={active ? "page" : undefined}
  aria-expanded={expanded}
  data-fid={fid}
  {onclick}
>
  {#if verdict !== undefined}
    <span class="mark"><VerdictDot {verdict} /></span>
  {:else if glyph !== undefined}
    <Icon {glyph} size={glyphSize} strokeTone={tone} />
  {/if}
  <span class="label" class:strong class:mono={mono || nested}>{label}</span>
  {#if note !== undefined}
    <span class="note">{note}</span>
  {:else}
    <span class="note count">{count}</span>
  {/if}
</button>

<style>
  .nav-row {
    width: 100%;
    height: 30px;
    padding: 0 var(--space-8);
    border: 0;
    border-radius: 6px;
    display: flex;
    align-items: center;
    gap: var(--space-8);
    flex: none;
    font: inherit;
    font-size: var(--fs-12-5);
    text-align: left;
    white-space: nowrap;
    color: var(--tx);
    background: none;
    cursor: pointer;
    transition: background-color var(--motion) ease-out;
  }

  .nav-row.nested {
    padding-left: var(--space-22);
  }

  .nav-row:hover {
    background: var(--hover);
  }

  .nav-row.active {
    background: var(--active);
  }

  .mark {
    width: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }

  .label {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .label.strong {
    color: var(--fg);
    font-weight: 500;
  }

  .label.mono {
    font-family: var(--mono);
    font-size: var(--fs-12);
  }

  .note {
    flex: none;
    font-size: var(--fs-11);
    color: var(--di);
  }

  .note.count {
    font-variant-numeric: tabular-nums;
  }
</style>
