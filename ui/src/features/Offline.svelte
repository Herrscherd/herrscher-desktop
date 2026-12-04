<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, EmptyState, RotateCw, Unplug } from "../lib/ui";

interface Props {
  failure: Failure;
  onretry: () => void;
}

let { failure, onretry }: Props = $props();

const { t } = useLocale();
</script>

<EmptyState glyph={Unplug} tone="err" title={t("daemon.offline")} description={t(`failure.${failure.code}`)}>
  {#snippet actions()}
    <Button variant="primary" icon={RotateCw} onclick={onretry}>{t("daemon.retry")}</Button>
  {/snippet}
</EmptyState>
