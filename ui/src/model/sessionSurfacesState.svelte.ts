import {
  emptyLayout,
  type PanelSurface,
  type SurfaceLayout,
  type SurfaceTab,
  withSurface,
} from "./surfaceLayout";

export class SessionSurfacesState {
  menuOpen = $state(false);
  #layouts = $state.raw<ReadonlyMap<string, SurfaceLayout>>(new Map());

  layoutOf(session: string): SurfaceLayout | null {
    return this.#layouts.get(session) ?? null;
  }

  show(session: string, surface: PanelSurface, whole = false): void {
    this.#save(session, withSurface(this.layoutOf(session) ?? emptyLayout, surface, whole));
  }

  select(session: string, active: SurfaceTab): void {
    const layout = this.layoutOf(session);
    if (layout !== null) {
      this.#save(session, { ...layout, active });
    }
  }

  shrink(session: string): void {
    const layout = this.layoutOf(session);
    if (layout !== null) {
      this.#save(session, { ...layout, whole: false });
    }
  }

  close(session: string): void {
    const layouts = new Map(this.#layouts);
    layouts.delete(session);
    this.#layouts = layouts;
  }

  #save(session: string, layout: SurfaceLayout): void {
    this.#layouts = new Map(this.#layouts).set(session, layout);
  }
}
