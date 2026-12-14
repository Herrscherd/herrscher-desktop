<script module lang="ts">
export interface DataColumn {
  key: string;
  label: string;
  sort?: "ascending" | "descending" | "none";
  width?: string | undefined;
  compactWidth?: string | undefined;
  hideWhenCompact?: boolean | undefined;
  align?: "start" | "end" | undefined;
}
</script>

<script lang="ts" generics="Row">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  columns: DataColumn[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  cell: Snippet<[Row, string, boolean]>;
  onsort?: (key: string) => void;
  wrap?: boolean;
  compactMaxWidth?: number;
  compactWrap?: boolean;
  head?: "default" | "label" | "plain";
  rowHeight?: number | undefined;
}

let {
  label,
  columns,
  rows,
  rowKey,
  cell,
  onsort,
  wrap = false,
  compactMaxWidth = 1100,
  compactWrap = false,
  head = "default",
  rowHeight = undefined,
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

<div class="scroll" bind:this={scroller}>
  <table aria-label={label} class:wrap={wrap && !flowing} class:flowing class:label-head={head === "label"} class:plain-head={head === "plain"} style:--row-height={rowHeight === undefined ? undefined : `${rowHeight}px`}>
    <colgroup>
      {#each shownColumns as column (column.key)}
        <col style:width={widthOf(column)} />
      {/each}
    </colgroup>
    <thead>
      <tr>
        {#each shownColumns as column (column.key)}
          <th scope="col" aria-sort={column.sort} style:text-align={column.align === "end" ? "right" : undefined}>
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
            <td style:text-align={column.align === "end" ? "right" : undefined}>{@render cell(row, column.key, compact)}</td>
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

  th:first-child,
  td:first-child {
    padding-left: 14px;
  }

  th:last-child,
  td:last-child {
    padding-right: 10px;
  }

  table.label-head th {
    height: 32px;
    background: rgba(255, 255, 255, 0.015);
    font-size: 11px;
    font-weight: 500;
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

  tbody tr:hover {
    background: var(--hover);
  }

  table.plain-head thead tr {
    height: 34px;
  }

  table.plain-head th {
    height: 15.9px;
    line-height: 15.9px;
    padding: 0;
    background: transparent;
    font-size: 11px;
    font-weight: 500;
  }

  table.plain-head th:first-child {
    padding-left: 40px;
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
