import { mount } from "svelte";
import App from "./App.svelte";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./theme.css";
import { zoomStorage } from "./model/zoom";
import { startInterface } from "./start";
import { setWebviewZoom } from "./zoom";

const target = document.getElementById("root");
if (target) {
  void startInterface(
    target,
    (element, zoomRefused) => mount(App, { target: element, props: { zoomRefused } }),
    setWebviewZoom,
    zoomStorage(),
  );
}
