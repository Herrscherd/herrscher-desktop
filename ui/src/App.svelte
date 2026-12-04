<script lang="ts">
import Shell from "./features/Shell.svelte";
import { detectLanguage } from "./i18n";
import { provideLocale } from "./i18n/context";
import { Workspace } from "./model/workspace.svelte";

const { language } = provideLocale(detectLanguage(navigator.languages));
const workspace = new Workspace(language);
</script>

<Shell {workspace} />
