<script lang="ts">
import { useLocale } from "../i18n/context";
import { MessageSquare, Rail, RailItem } from "../lib/ui";

interface Props {
  running: number;
}

let { running }: Props = $props();

const { t } = useLocale();
</script>

<Rail label={t("rail.label")}>
  <RailItem glyph={MessageSquare} label={t("rail.sessions")} active count={running} />
</Rail>
