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
  #stepped = false;
  readonly #storage: FlagStorage | null;
  readonly #apply: (level: ZoomLevel) => Promise<boolean>;

  constructor(
    storage: FlagStorage | null,
    apply: (level: ZoomLevel) => Promise<boolean>,
    startup: Promise<boolean> = Promise.resolve(true),
  ) {
    this.#storage = storage;
    this.#apply = apply;
    this.#level = readZoomLevel(storage);
    void startup.then((applied) => {
      if (!this.#stepped) {
        this.#refused = !applied;
      }
    });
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
    this.#stepped = true;
    writeZoomLevel(this.#storage, next);
    this.#refused = !(await this.#apply(next));
  }
}
