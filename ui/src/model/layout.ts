export const sidebarCollapseWidth = 900;
export const panelOverlayWidth = 1100;
export const singleColumnWidth = 600;

export function collapsesSidebar(viewportWidth: number): boolean {
  return viewportWidth < sidebarCollapseWidth;
}

export function overlaysPanel(viewportWidth: number): boolean {
  return viewportWidth < panelOverlayWidth;
}

export function fitsSingleColumn(viewportWidth: number): boolean {
  return viewportWidth < singleColumnWidth;
}
