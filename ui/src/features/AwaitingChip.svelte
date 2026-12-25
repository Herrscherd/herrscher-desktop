<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, CollapsibleLabel, Shield, Stack } from "../lib/ui";

const { t } = useLocale();
const label = $derived(t("subagents.awaiting"));
</script>

<Stack direction="row" marginCss="0 0 0 var(--space-4)" minWidthCss="max-content">
  <Chip tone="warn" icon={Shield} iconSize={11} title={label} spoken={label}><CollapsibleLabel text={label} collapseAt={3} /></Chip>
</Stack>
