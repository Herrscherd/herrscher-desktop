<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Code, SettingRow } from "../lib/ui";

interface Props {
  title: string;
  description: string;
  command: string;
  divided?: boolean;
}

let { title, description, command, divided = false }: Props = $props();

const { t } = useLocale();
let copyFailed = $state(false);

async function copyCommand() {
  try {
    await navigator.clipboard.writeText(command);
    copyFailed = false;
  } catch {
    copyFailed = true;
  }
}
</script>

<SettingRow {title} {description} {divided} problem={copyFailed ? t("follow.copyFailed") : undefined}>
  {#snippet control()}
    <Code>{command}</Code>
    <Button variant="outline" size="sm" label={t("settings.copyCommand", { command })} onclick={() => void copyCommand()}>{t("editors.copy")}</Button>
  {/snippet}
</SettingRow>
