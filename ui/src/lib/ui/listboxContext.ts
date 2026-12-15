import type { ListboxState } from "./listboxState.svelte";

export const listboxKey = Symbol("listbox");

export interface ListboxContext {
  readonly current: ListboxState;
}
