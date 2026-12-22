export interface GridView {
  top: number;
  height: number;
  scrollHeight: number;
  paddingTop: number;
  paddingBottom: number;
  rowGap: number;
  columns: number;
  count: number;
}

export function itemsInView(view: GridView): { from: number; to: number } {
  const rows = Math.ceil(view.count / view.columns);
  const listHeight = view.scrollHeight - view.paddingTop - view.paddingBottom + view.rowGap;
  const rowHeight = listHeight / rows;
  const firstRow = Math.max(0, Math.floor((view.top - view.paddingTop + view.rowGap) / rowHeight));
  const endRow = Math.ceil((view.top + view.height - view.paddingTop) / rowHeight);
  return {
    from: firstRow * view.columns,
    to: Math.min(endRow * view.columns, view.count),
  };
}
