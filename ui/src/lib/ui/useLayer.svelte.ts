import { type LayerToken, layers } from "./layers";

export function useLayer(isOpen: () => boolean = () => true): () => boolean {
  let token: LayerToken | undefined;
  $effect(() => {
    if (!isOpen()) {
      return;
    }
    const opened = layers.push();
    token = opened;
    return () => {
      layers.release(opened);
    };
  });
  return () => token !== undefined && layers.isTop(token);
}
