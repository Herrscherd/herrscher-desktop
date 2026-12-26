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
</script>

<script lang="ts" generics="Row">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  label: string;
  columns: DataColumn[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  rowFid?: ((row: Row) => string) | undefined;
  cell: Snippet<[Row, string, boolean]>;
  onsort?: (key: string) => void;
  wrap?: boolean;
  compactMaxWidth?: number;
  rowHeight?: number | undefined;
  tightRows?: boolean;
  compactWrap?: boolean;
}

let {
  fid = undefined,
  label,
  columns,
  rows,
  rowKey,
  rowFid = undefined,
  cell,
  onsort,
  wrap = false,
  compactMaxWidth = 1100,
  rowHeight = undefined,
  tightRows = false,
  compactWrap = false,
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
  <table aria-label={label} class:wrap={wrap && !flowing} class:flowing class:tight={tightRows && !compact} style:--row-height={rowHeight === undefined ? undefined : `${rowHeight}px`}>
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
        <tr data-fid={rowFid?.(row)}>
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
    font-size: var(--fs-12-5);
  }

  th {
    height: 30px;
    padding: 0 var(--space-10);
    color: var(--di);
    font-size: var(--fs-11-5);
    font-weight: 400;
    text-align: left;
    white-space: nowrap;
  }

  td {
    height: var(--row-height, 38px);
    padding: var(--space-4) var(--space-10);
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
    padding-left: var(--space-14);
  }

  th:last-child,
  td:last-child {
    padding-right: var(--space-10);
  }

  table.tight td {
    padding-block: 0;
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
