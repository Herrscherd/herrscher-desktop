export interface ListboxContext {
  readonly activeId: string | undefined;
  activate(id: string): void;
}

export const listboxKey = Symbol("listbox");
