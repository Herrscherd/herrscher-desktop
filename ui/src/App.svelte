<script lang="ts">
import Shell from "./features/Shell.svelte";
import { detectLanguage } from "./i18n";
import { provideLocale } from "./i18n/context";
import { Registry } from "./model/registry.svelte";
import { themeAttribute } from "./model/theme";
import { Workspace } from "./model/workspace.svelte";

const locale = provideLocale(detectLanguage(navigator.languages));
const workspace = new Workspace(locale.language);
const registry = new Registry(locale);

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
