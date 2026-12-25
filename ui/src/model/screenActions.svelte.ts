import type { ScreenActionId } from "./actions";

export type ScreenActionHandlers = Partial<Record<ScreenActionId, () => void>>;

export class ScreenActions {
  #handlers = $state.raw<ScreenActionHandlers>({});
  readonly offered = $derived(Object.keys(this.#handlers) as ScreenActionId[]);

  offer(handlers: ScreenActionHandlers): () => void {
    this.#handlers = handlers;
    return () => {
      if (this.#handlers === handlers) {
        this.#handlers = {};
      }
    };
  }

  run(action: ScreenActionId): void {
    this.#handlers[action]?.();
  }
}
