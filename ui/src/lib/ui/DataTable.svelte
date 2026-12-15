<script module lang="ts">
export interface DataColumn {
  key: string;
  label: string;
  sort?: "ascending" | "descending" | "none" | undefined;
  width?: string | undefined;
  align?: "start" | "end" | undefined;
  compactWidth?: string | undefined;
  hideWhenCompact?: boolean | undefined;
}

export interface SortState<Key extends string> {
  key: Key;
  direction: "ascending" | "descending";
}

export function ariaSortOf<Key extends string>(state: SortState<Key>, key: Key): DataColumn["sort"] {
  return state.key === key ? state.direction : undefined;
}
</script>

<script lang="ts" generics="Row">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  label: string;
  columns: DataColumn[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  cell: Snippet<[Row, string, boolean]>;
  onsort?: (key: string) => void;
  wrap?: boolean;
  compactMaxWidth?: number;
  rowHeight?: number | undefined;
  compactWrap?: boolean;
  headerVariant?: "default" | "label";
  firstPadLeft?: string | undefined;
}

let {
  fid = undefined,
  label,
  columns,
  rows,
  rowKey,
  cell,
  onsort,
  wrap = false,
  compactMaxWidth = 1100,
  rowHeight = undefined,
  compactWrap = false,
  headerVariant = "default",
  firstPadLeft = undefined,
}: Props = $props();

let scroller: HTMLDivElement | undefined = $state();
let scrollerWidth: number | undefined = $state();

const compact = $derived(scrollerWidth !== undefined && scrollerWidth <= compactMaxWidth);
const shownColumns = $derived(compact ? columns.filter((column) => column.hideWhenCompact !== true) : columns);
const flowing = $derived(compactWrap && compact);

function widthOf(column: DataColumn): string | undefined {
  return compact ? (column.compactWidth ?? column.width) : column.width;
}

$effect(() => {
  const element = scroller;
  if (element === undefined || typeof ResizeObserver === "undefined") {
    return;
  }
  const observer = new ResizeObserver(([entry]) => {
    scrollerWidth = entry?.contentRect.width;
  });
  observer.observe(element);
  return () => observer.disconnect();
});
</script>

<div class="scroll" data-fid={fid} bind:this={scroller}>
  <table aria-label={label} class:wrap={wrap && !flowing} class:flowing class:labelHeader={headerVariant === "label"} style:--row-height={rowHeight === undefined ? undefined : `${rowHeight}px`} style:--first-pad-left={firstPadLeft}>
    <colgroup>
      {#each shownColumns as column (column.key)}
        <col style:width={widthOf(column)} />
      {/each}
    </colgroup>
    <thead>
      <tr>
        {#each shownColumns as column (column.key)}
          <th scope="col" aria-sort={column.sort} class:end={column.align === "end"}>
            {#if column.sort !== undefined && onsort !== undefined}
              <button type="button" class="sort" onclick={() => onsort(column.key)}>{column.label}</button>
            {:else}
              {column.label}
            {/if}
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each rows as row (rowKey(row))}
        <tr>
          {#each shownColumns as column (column.key)}
            <td class:end={column.align === "end"}>{@render cell(row, column.key, compact)}</td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .scroll {
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    font-size: 12.5px;
  }

  th {
    height: 30px;
    padding: 0 10px;
    color: var(--di);
    font-size: 11.5px;
    font-weight: 400;
    text-align: left;
    white-space: nowrap;
  }

  td {
    height: var(--row-height, 38px);
    padding: 0 10px;
    border-top: 1px solid var(--line);
    vertical-align: middle;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  th.end,
  td.end {
    text-align: right;
  }

  th:first-child,
  td:first-child {
    padding-left: var(--first-pad-left, 14px);
  }

  th:last-child,
  td:last-child {
    padding-right: 10px;
  }

  table.wrap {
    table-layout: auto;
    width: max-content;
    min-width: 100%;
  }

  table.flowing th,
  table.flowing td {
    white-space: normal;
    overflow-wrap: anywhere;
    overflow: visible;
    text-overflow: clip;
  }

  table.wrap th,
  table.wrap td {
    white-space: nowrap;
    overflow: visible;
    text-overflow: clip;
  }

  table.labelHeader th {
    height: auto;
    padding: 0;
    color: var(--di);
    font-size: 11px;
    font-weight: 500;
    line-height: 1.45;
  }

  table.labelHeader th:first-child {
    padding-left: var(--first-pad-left, 14px);
  }

  table.labelHeader th:last-child {
    padding-right: 0;
  }

  tbody tr:hover {
    background: var(--hover);
  }

  .sort {
    all: unset;
    cursor: pointer;
    border-radius: 4px;
    color: inherit;
    font: inherit;
  }

  .sort:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
</style>
