import { mount } from "svelte";
import App from "./App.svelte";
import { loadFixture } from "./fixture/gate";
import "./fonts.css";
import "./theme.css";
import { zoomStorage } from "./model/zoom";
import { startInterface } from "./start";
import { setWebviewZoom } from "./zoom";

const fixtureModule = await loadFixture();
const fixture = fixtureModule?.currentFixture() ?? null;
if (fixture !== null) {
  fixtureModule?.stopClock(fixture.nowMs);
}
const applyZoom =
  fixture === null || fixtureModule === null ? setWebviewZoom : fixtureModule.acceptZoom;
const target = document.getElementById("root");
if (target) {
  void startInterface(
    target,
    (element, zoomStartup) =>
      mount(App, { target: element, props: { zoomStartup, fixture, applyZoom } }),
    applyZoom,
    zoomStorage(),
  );
}
