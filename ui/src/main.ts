import { mount } from "svelte";
import App from "./App.svelte";
import { loadFixture } from "./fixture/gate";
import "./fonts.css";
import "./theme.css";
import { zoomStorage } from "./model/zoom";
import { startInterface } from "./start";
import { setWebviewZoom } from "./zoom";

const fixture = (await loadFixture())?.currentFixture() ?? null;
const target = document.getElementById("root");
if (target) {
  void startInterface(
    target,
    (element, zoomStartup) => mount(App, { target: element, props: { zoomStartup, fixture } }),
    setWebviewZoom,
    zoomStorage(),
  );
}
