import { untrack } from "svelte";
import {
  type ListboxKeyAction,
  type ListboxOptionState,
  type ListboxStart,
  listboxKeyAction,
  resolveActiveId,
  stepActiveId,
} from "../../model/listbox";

export interface ListboxRegistration extends ListboxOptionState {
  readonly index: number;
  choose(): void;
}

export class ListboxState {
  activeId = $state<string | undefined>(undefined);
  start = $state<ListboxStart>("first");
  #registrations = $state.raw<ListboxRegistration[]>([]);

  get options(): readonly ListboxRegistration[] {
    return [...this.#registrations].sort((left, right) => left.index - right.index);
  }

  register(registration: ListboxRegistration): () => void {
    untrack(() => {
      this.#registrations = [...this.#registrations, registration];
    });
    return () => {
      untrack(() => {
        this.#registrations = this.#registrations.filter((entry) => entry !== registration);
      });
    };
  }

  activate(id: string) {
    const registration = this.#registrations.find((entry) => entry.id === id);
    if (registration !== undefined && !registration.disabled) {
      this.activeId = id;
    }
  }

  keydown(event: KeyboardEvent, onnone?: () => void) {
    const action = listboxKeyAction({ key: event.key, isComposing: event.isComposing });
    if (action === null) {
      return;
    }
    const movesCaret = action === "first" || action === "last";
    if (movesCaret && event.target instanceof HTMLInputElement) {
      return;
    }
    event.preventDefault();
    this.perform(action, onnone);
  }

  choose(onnone?: () => void) {
    this.perform("choose", onnone);
  }

  rest(start: ListboxStart) {
    this.start = start;
    this.activeId = undefined;
  }

  reconcile() {
    const next = resolveActiveId(this.options, this.activeId, this.start);
    if (next !== this.activeId) {
      this.activeId = next;
    }
  }

  private perform(action: ListboxKeyAction, onnone?: () => void) {
    if (action !== "choose") {
      this.activeId = stepActiveId(this.options, this.activeId, action);
      return;
    }
    const registration = this.#registrations.find((entry) => entry.id === this.activeId);
    if (registration === undefined) {
      onnone?.();
      return;
    }
    registration.choose();
  }
}
