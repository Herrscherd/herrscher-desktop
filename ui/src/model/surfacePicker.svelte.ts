import { fixtureOverlay } from "./fixtureOverlay";
import type { RailEntry, Text } from "./registry";

export interface PickerSections {
  inRail: RailEntry[];
  available: RailEntry[];
}

function presentsItself(entry: RailEntry): boolean {
  return entry.route.source === "plugin" && entry.description !== null;
}

export function pickerSections(
  rail: readonly RailEntry[],
  query: string,
  label: (text: Text) => string,
): PickerSections {
  const needle = query.trim().toLocaleLowerCase();
  const matching = rail.filter((entry) => label(entry.text).toLocaleLowerCase().includes(needle));
  const shown = matching.filter((entry) => !entry.hidden);
  return {
    inRail: needle === "" ? shown.filter(presentsItself) : shown,
    available: matching.filter((entry) => entry.hidden),
  };
}

export class SurfacePickerState {
  #open = $state(fixtureOverlay()?.surfaces ?? false);
  query = $state("");

  get open() {
    return this.#open;
  }

  toggle() {
    if (this.open) {
      this.hide();
    } else {
      this.#open = true;
    }
  }

  hide() {
    this.#open = false;
    this.query = "";
  }
}
