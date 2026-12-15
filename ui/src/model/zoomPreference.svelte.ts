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
  #refused = $state(false);
  readonly #storage: FlagStorage | null;
  readonly #apply: (level: ZoomLevel) => Promise<boolean>;

  constructor(
    storage: FlagStorage | null,
    apply: (level: ZoomLevel) => Promise<boolean>,
    refused = false,
  ) {
    this.#storage = storage;
    this.#apply = apply;
    this.#level = readZoomLevel(storage);
    this.#refused = refused;
  }

  get level(): ZoomLevel {
    return this.#level;
  }

  get refused(): boolean {
    return this.#refused;
  }

  async change(action: ZoomAction): Promise<void> {
    const next = zoomAfter(this.#level, action);
    this.#level = next;
    writeZoomLevel(this.#storage, next);
    this.#refused = !(await this.#apply(next));
  }
}
