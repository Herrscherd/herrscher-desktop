<script lang="ts">
import { useLocale } from "../i18n/context";
import { Dialog, Preformatted, Stack, Text } from "../lib/ui";

interface Props {
  trace: string;
  onclose: () => void;
}

let { trace, onclose }: Props = $props();

const { t } = useLocale();
</script>

<Dialog compact title={t("mcp.action.journal")} closeLabel={t("mcp.dialog.close")} {onclose}>
  <Stack direction="column" paddingCss="var(--space-8) 0 var(--space-12)">
    {#if trace === ""}
      <Text size="sm" tone="di">{t("mcp.journal.empty")}</Text>
    {:else}
      <Preformatted text={trace} />
    {/if}
  </Stack>
</Dialog>
