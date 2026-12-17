import { fixtureOverlay } from "./fixtureOverlay";

export class SurfacePickerState {
  open = $state(fixtureOverlay()?.surfaces ?? false);
  query = $state("");

  toggle() {
    if (this.open) {
      this.hide();
    } else {
      this.open = true;
    }
  }

  hide() {
    this.open = false;
    this.query = "";
  }

  follow(railShown: boolean) {
    if (!railShown) {
      this.hide();
    }
  }
}
