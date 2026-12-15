export type LayerToken = symbol;

export interface LayerStack {
  push(): LayerToken;
  release(token: LayerToken): void;
  isTop(token: LayerToken): boolean;
  isEmpty(): boolean;
}

export function createLayerStack(): LayerStack {
  const tokens: LayerToken[] = [];
  return {
    push() {
      const token = Symbol("layer");
      tokens.push(token);
      return token;
    },
    release(token) {
      const index = tokens.indexOf(token);
      if (index !== -1) {
        tokens.splice(index, 1);
      }
    },
    isTop(token) {
      return tokens.at(-1) === token;
    },
    isEmpty() {
      return tokens.length === 0;
    },
  };
}

export const layers = createLayerStack();
