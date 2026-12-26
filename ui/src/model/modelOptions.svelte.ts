import type { Language } from "../i18n";
import { loadModels } from "./creation";
import type { ModelOption } from "./models";

export function modelOptions(
  language: Language,
  online: () => boolean,
): { readonly items: ModelOption[] } {
  let items = $state<ModelOption[]>([]);
  $effect(() => {
    if (!online()) {
      return;
    }
    let stale = false;
    void loadModels(language).then((listing) => {
      if (!stale && listing.ok) {
        items = listing.items;
      }
    });
    return () => {
      stale = true;
    };
  });
  return {
    get items() {
      return items;
    },
  };
}
