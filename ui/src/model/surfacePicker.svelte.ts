import { fixtureOverlay } from "./fixtureOverlay";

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
