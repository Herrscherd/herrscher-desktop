import { mount } from "svelte";
import App from "./App.svelte";
import "./theme.css";

const target = document.getElementById("root");
if (target) {
  mount(App, { target });
}
