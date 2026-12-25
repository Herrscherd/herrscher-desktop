<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, Shield, Stack } from "../lib/ui";

const { t } = useLocale();
</script>

<Stack direction="row" marginCss="0 0 0 var(--space-4)" minWidthCss="max-content">
  <Chip tone="warn" icon={Shield} iconSize={11}>{t("subagents.awaiting")}</Chip>
</Stack>
