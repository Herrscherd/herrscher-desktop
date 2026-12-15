import { mount } from "svelte";
import App from "./App.svelte";
import { loadFixture } from "./fixture/gate";
import "./fonts.css";
import "./theme.css";

const fixture = (await loadFixture())?.currentFixture() ?? null;
const target = document.getElementById("root");
if (target) {
  mount(App, { target, props: { fixture } });
}
