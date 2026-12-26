<script lang="ts" module>
export interface CheckColumn {
  key: string;
  label: string;
}
</script>

<script lang="ts" generics="Row">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  label: string;
  corner: string;
  columns: readonly CheckColumn[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  mark: Snippet<[string]>;
  head: Snippet<[Row]>;
  cell: Snippet<[Row, CheckColumn]>;
}

let { fid = undefined, label, corner, columns, rows, rowKey, mark, head, cell }: Props = $props();
</script>

<div class="scroll" data-fid={fid}>
  <table aria-label={label} style:--columns={columns.length}>
    <colgroup>
      <col />
      {#each columns as column (column.key)}
        <col class="choice" />
      {/each}
    </colgroup>
    <thead>
      <tr>
        <th scope="col" class="corner">{corner}</th>
        {#each columns as column (column.key)}
          <th scope="col"><span class="column">{@render mark(column.key)}<span class="name" title={column.label}>{column.label}</span></span></th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each rows as row (rowKey(row))}
        <tr>
          <th scope="row">{@render head(row)}</th>
          {#each columns as column (column.key)}
            <td><span class="cell">{@render cell(row, column)}</span></td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .scroll {
    overflow-x: auto;
    border-radius: var(--r-md);
  }

  table {
    width: 100%;
    min-width: calc(var(--size-230) + var(--columns) * var(--size-84) + var(--space-14));
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 0;
  }

  .choice {
    width: var(--size-84);
  }

  .choice:last-child {
    width: calc(var(--size-84) + var(--space-14));
  }

  th {
    font-weight: inherit;
    text-align: left;
  }

  thead th {
    height: var(--size-36);
    padding: 0;
    box-sizing: border-box;
    border-bottom: 1px solid var(--line);
    background: var(--foot);
    font-size: var(--fs-11);
    font-weight: 500;
    color: var(--di);
  }

  thead .corner,
  tbody th {
    padding-left: var(--space-14);
  }

  .column,
  .cell {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-4);
  }

  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  tbody th,
  td {
    height: var(--size-48);
    box-sizing: border-box;
    padding-block: var(--space-7);
    border-top: 1px solid var(--line);
    vertical-align: middle;
  }

  td {
    padding-inline: 0;
  }

  th:last-child,
  td:last-child {
    padding-right: var(--space-14);
  }
</style>
