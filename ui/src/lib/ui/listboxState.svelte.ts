import { untrack } from "svelte";
import {
  activateId,
  type ListboxKeyAction,
  type ListboxOptionState,
  type ListboxStart,
  listboxKeyAction,
  resolveActiveId,
  stepActiveId,
} from "../../model/listbox";
import { listboxPressOf } from "./listboxPress";

export interface ListboxRegistration extends ListboxOptionState {
  readonly index: number;
  choose(): void;
}

export interface ListboxOptions {
  readonly wrap?: boolean;
}

export class ListboxState {
  activeId = $state<string | undefined>(undefined);
  start = $state<ListboxStart>("first");
  #registrations = $state.raw<ListboxRegistration[]>([]);
  readonly #wrap: boolean;

  constructor({ wrap = true }: ListboxOptions = {}) {
    this.#wrap = wrap;
  }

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
    this.activeId = activateId(this.#registrations, this.activeId, id);
  }

  keydown(event: KeyboardEvent, onnone?: () => void) {
    const action = listboxKeyAction(listboxPressOf(event));
    if (action === null) {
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
      this.activeId = stepActiveId(this.options, this.activeId, action, this.#wrap);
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
