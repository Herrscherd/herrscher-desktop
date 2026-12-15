<script lang="ts">
import Shell from "./features/Shell.svelte";
import { detectLanguage } from "./i18n";
import { provideLocale } from "./i18n/context";
import { Registry } from "./model/registry.svelte";
import { themeAttribute } from "./model/theme";
import { Workspace } from "./model/workspace.svelte";
import { zoomActionOfPress } from "./model/zoom";
import { setWebviewZoom } from "./zoom";

const locale = provideLocale(detectLanguage(navigator.languages));
const workspace = new Workspace(locale.language);
const registry = new Registry(locale);

$effect(() => {
  workspace.mutedNotices = registry.mutedNotices;
  workspace.turnsOnlyWhenAway = registry.turnsOnlyWhenAway;
  workspace.quietHours = registry.quietHours;
});

$effect(() => {
  workspace.windowFocused = document.hasFocus();
  const focused = () => {
    workspace.windowFocused = true;
    workspace.resumeAppFollow();
  };
  const blurred = () => {
    workspace.windowFocused = false;
  };
  const networkBack = () => {
    void workspace.networkBack();
  };
  window.addEventListener("focus", focused);
  window.addEventListener("blur", blurred);
  window.addEventListener("online", networkBack);
  return () => {
    window.removeEventListener("focus", focused);
    window.removeEventListener("blur", blurred);
    window.removeEventListener("online", networkBack);
  };
});

$effect(() => {
  const { density, accent } = registry.profile.appearance;
  document.documentElement.dataset.density = density;
  document.documentElement.dataset.accent = accent;
});

$effect(() => {
  const mac = /Mac/.test(navigator.platform);
  const zoomOnKey = (event: KeyboardEvent) => {
    const action = zoomActionOfPress(event, mac);
    if (action !== null) {
      event.preventDefault();
      void registry.changeZoom(action);
    }
  };
  window.addEventListener("keydown", zoomOnKey, { capture: true });
  return () => window.removeEventListener("keydown", zoomOnKey, { capture: true });
});

$effect(() => {
  void setWebviewZoom(registry.zoom);
});

$effect(() => {
  const attribute = themeAttribute(registry.theme);
  if (attribute === null) {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = attribute;
  }
});
</script>

<Shell {workspace} {registry} />
