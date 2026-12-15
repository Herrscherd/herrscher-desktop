import type { FlagStorage } from "./focus";
import {
  defaultZoom,
  readZoomLevel,
  writeZoomLevel,
  type ZoomAction,
  type ZoomLevel,
  zoomAfter,
} from "./zoom";

export class ZoomPreference {
  #level = $state<ZoomLevel>(defaultZoom);
  readonly #storage: FlagStorage | null;
  readonly #apply: (level: ZoomLevel) => Promise<void>;

  constructor(storage: FlagStorage | null, apply: (level: ZoomLevel) => Promise<void>) {
    this.#storage = storage;
    this.#apply = apply;
    this.#level = readZoomLevel(storage);
  }

  get level(): ZoomLevel {
    return this.#level;
  }

  change(action: ZoomAction): Promise<void> {
    const next = zoomAfter(this.#level, action);
    this.#level = next;
    writeZoomLevel(this.#storage, next);
    return this.#apply(next);
  }
}
