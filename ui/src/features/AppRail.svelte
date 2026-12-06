<script lang="ts">
import { useLocale } from "../i18n/context";
import { MessageSquare, Rail, RailItem, Settings } from "../lib/ui";

interface Props {
  running: number;
}

let { running }: Props = $props();

const { t } = useLocale();
</script>

<Rail label={t("rail.label")}>
  <RailItem glyph={MessageSquare} label={t("rail.sessions")} active count={running} />
  {#snippet footer()}
    <RailItem glyph={Settings} label={t("rail.settings")} disabled />
  {/snippet}
</Rail>
