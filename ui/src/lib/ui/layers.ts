export type LayerToken = symbol;

export type Dismiss = (event: KeyboardEvent) => boolean;

export interface LayerRequest {
  readonly dismiss?: Dismiss | undefined;
  readonly fallback?: (() => HTMLElement | null) | undefined;
}

export interface LayerEntry {
  readonly dismiss: Dismiss | undefined;
  readonly fallback: (() => HTMLElement | null) | undefined;
  readonly returnTo: HTMLElement | null;
}

export interface LayerDeps {
  focused(): HTMLElement | null;
  restore(entry: LayerEntry): void;
}

export interface LayerStack {
  push(request: LayerRequest): LayerToken;
  release(token: LayerToken): void;
  isTop(token: LayerToken): boolean;
  isEmpty(): boolean;
  dismissTop(event: KeyboardEvent): boolean;
}

interface StackedLayer {
  readonly token: LayerToken;
  readonly entry: LayerEntry;
}

export function createLayerStack(deps: LayerDeps): LayerStack {
  const stack: StackedLayer[] = [];
  return {
    push(request) {
      const token = Symbol("layer");
      const entry: LayerEntry = {
        dismiss: request.dismiss,
        fallback: request.fallback,
        returnTo: deps.focused(),
      };
      stack.push({ token, entry });
      return token;
    },
    release(token) {
      const index = stack.findIndex((layer) => layer.token === token);
      if (index === -1) {
        return;
      }
      const wasTop = index === stack.length - 1;
      const [released] = stack.splice(index, 1);
      if (wasTop && released !== undefined) {
        deps.restore(released.entry);
      }
    },
    isTop(token) {
      return stack.at(-1)?.token === token;
    },
    isEmpty() {
      return stack.length === 0;
    },
    dismissTop(event) {
      const dismiss = stack.at(-1)?.entry.dismiss;
      return dismiss?.(event) ?? false;
    },
  };
}
