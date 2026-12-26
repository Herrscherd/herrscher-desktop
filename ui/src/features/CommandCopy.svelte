<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Preformatted, Stack, Text } from "../lib/ui";

interface Props {
  command: string;
}

let { command }: Props = $props();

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

<Stack direction="column" gapCss="var(--space-6)">
  <Text size="sm" tone="di">{t("providers.account.command")}</Text>
  <Stack direction="row" align="center" gapCss="var(--space-12)">
    <Stack grow><Preformatted text={command} /></Stack>
    <Button variant="outline" size="sm" label={t("settings.copyCommand", { command })} onclick={() => void copyCommand()}>{t("editors.copy")}</Button>
  </Stack>
  {#if copyFailed}
    <Text as="p" size="sm" tone="warn">{t("follow.copyFailed")}</Text>
  {/if}
</Stack>
