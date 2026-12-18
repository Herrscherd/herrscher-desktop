<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Code, Notice, SettingRow, Stack } from "../lib/ui";
import SettingsPageHead from "./SettingsPageHead.svelte";
import type { SettingsPageProps } from "./settingsPageProps";

const { t } = useLocale();
const mcpCommand = "herrscher mcp";
let copyFailed = $state(false);

async function copyMcpCommand() {
  try {
    await navigator.clipboard.writeText(mcpCommand);
    copyFailed = false;
  } catch {
    copyFailed = true;
  }
}
let { registry: _registry }: Partial<SettingsPageProps> = $props();
</script>

<SettingsPageHead title={t("settings.nav.editors")} description={t("editors.description")} descriptionWidth="560px" />

<Stack gap={2} marginCss="var(--space-16) 0 0">
  <Card bare>
    <SettingRow title={t("editors.mcp.title")} description={t("editors.mcp.description")}>
      {#snippet control()}
        <Code>{mcpCommand}</Code>
        <Button variant="outline" size="sm" onclick={() => void copyMcpCommand()}>{t("editors.copy")}</Button>
      {/snippet}
    </SettingRow>
  </Card>
  {#if copyFailed}
    <Notice lead={t("follow.copyFailed")} />
  {/if}
</Stack>
