import { fixtureOverlay } from "./fixtureOverlay";

export class SurfacePickerState {
  #requested = $state(fixtureOverlay()?.surfaces ?? false);
  #railShown: () => boolean;
  query = $state("");

  constructor(railShown: () => boolean) {
    this.#railShown = railShown;
  }

  get open() {
    return this.#requested && this.#railShown();
  }

  toggle() {
    if (this.open) {
      this.hide();
    } else {
      this.#requested = true;
      this.query = "";
    }
  }

  hide() {
    this.#requested = false;
    this.query = "";
  }
}
