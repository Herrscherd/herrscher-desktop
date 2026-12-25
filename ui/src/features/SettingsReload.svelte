<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, RotateCw, Text } from "../lib/ui";

interface Props {
  readAt: string | null;
  disabled: boolean;
  onreload: () => void;
}

let { readAt, disabled, onreload }: Props = $props();

const { t } = useLocale();
</script>

{#if readAt !== null}
  <Text size="xs" tone="di" numeric wrap="nowrap">{readAt}</Text>
{/if}
<Button variant="outline" size="sm" icon={RotateCw} iconSize={13} {disabled} onclick={onreload}>{t("settings.reload")}</Button>
