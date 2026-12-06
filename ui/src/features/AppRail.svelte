<script lang="ts">
import { useLocale } from "../i18n/context";
import { Compass, MessageSquare, Rail, RailItem, Settings } from "../lib/ui";

interface Props {
  running: number;
  firstRunOpen: boolean;
  firstRunEnabled: boolean;
  onfirstrun: () => void;
}

let { running, firstRunOpen, firstRunEnabled, onfirstrun }: Props = $props();

const { t } = useLocale();
</script>

<Rail label={t("rail.label")}>
  <RailItem glyph={MessageSquare} label={t("rail.sessions")} active={!firstRunOpen} count={running} />
  {#snippet footer()}
    <RailItem
      glyph={Compass}
      label={t("rail.firstRun")}
      active={firstRunOpen}
      disabled={!firstRunEnabled}
      onclick={onfirstrun}
    />
    <RailItem glyph={Settings} label={t("rail.settings")} disabled />
  {/snippet}
</Rail>
