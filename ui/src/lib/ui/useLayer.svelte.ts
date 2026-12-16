import { tick } from "svelte";
import { dismissesOnKey } from "../../model/dialogFocus";
import { firstConnected, returnCandidates } from "./focusReturn";
import { createLayerStack, type Dismiss, type LayerEntry, type LayerToken } from "./layers";

export interface LayerOptions {
  readonly dismiss?: Dismiss | undefined;
  readonly fallback?: (() => HTMLElement | null) | undefined;
}

function focusedElement(): HTMLElement | null {
  const active = document.activeElement;
  return active instanceof HTMLElement && active !== document.body ? active : null;
}

const returnLookup = {
  byId: (id: string) => document.getElementById(id),
  activeRailItem: () => document.querySelector<HTMLElement>('.rail [aria-current="page"]'),
};

function restoreFocus(entry: LayerEntry) {
  void tick().then(() => {
    if (focusedElement() !== null) {
      return;
    }
    firstConnected(returnCandidates(entry, returnLookup))?.focus();
  });
}

const layers = createLayerStack({ focused: focusedElement, restore: restoreFocus });

function dismissOnEscape(event: KeyboardEvent) {
  if (dismissesOnKey(event) && layers.dismissTop(event)) {
    event.preventDefault();
  }
}

let escapeListening = false;

function listenForEscape() {
  if (!escapeListening) {
    escapeListening = true;
    window.addEventListener("keydown", dismissOnEscape, true);
  }
}

export function useLayer(
  isOpen: () => boolean = () => true,
  options: LayerOptions = {},
): () => boolean {
  let token: LayerToken | undefined;
  $effect.pre(() => {
    if (!isOpen()) {
      return;
    }
    listenForEscape();
    const opened = layers.push(options);
    token = opened;
    return () => {
      layers.release(opened);
    };
  });
  return () => token !== undefined && layers.isTop(token);
}
