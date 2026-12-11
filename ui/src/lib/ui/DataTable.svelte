<script module lang="ts">
export interface DataColumn {
  key: string;
  label: string;
  sort?: "ascending" | "descending" | "none";
  width?: string | undefined;
  compactWidth?: string | undefined;
}
</script>

<script lang="ts" generics="Row">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  columns: DataColumn[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  cell: Snippet<[Row, string]>;
  onsort?: (key: string) => void;
}

let { label, columns, rows, rowKey, cell, onsort }: Props = $props();
</script>

<div class="scroll">
  <table aria-label={label}>
    <colgroup>
      {#each columns as column (column.key)}
        <col style:--col-width={column.width} style:--col-compact-width={column.compactWidth ?? column.width} />
      {/each}
    </colgroup>
    <thead>
      <tr>
        {#each columns as column (column.key)}
          <th scope="col" aria-sort={column.sort}>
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
          {#each columns as column (column.key)}
            <td>{@render cell(row, column.key)}</td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .scroll {
    overflow-x: auto;
    container: data-table / inline-size;
  }

  col {
    width: var(--col-width, auto);
  }

  @container data-table (max-width: 800px) {
    col {
      width: var(--col-compact-width, var(--col-width, auto));
    }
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
    height: 38px;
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
