import { mount } from "svelte";
import App from "./App.svelte";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./theme.css";

const target = document.getElementById("root");
if (target) {
  mount(App, { target });
}
