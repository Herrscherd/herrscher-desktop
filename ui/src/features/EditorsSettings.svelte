<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Code, Notice, SettingRow } from "../lib/ui";
import SettingsPageHead from "./SettingsPageHead.svelte";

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
</script>

<SettingsPageHead title={t("settings.nav.editors")} description={t("editors.description")} />

<div class="card-wrap">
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
</div>

<style>
  .card-wrap {
    margin-top: 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
</style>
