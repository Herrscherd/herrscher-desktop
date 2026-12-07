<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bot, Compass, FilePen, LayoutGrid, MessageSquare, Rail, RailItem, Settings } from "../lib/ui";

interface Props {
  running: number;
  firstRunOpen: boolean;
  firstRunEnabled: boolean;
  fleetOpen: boolean;
  agentsOpen: boolean;
  reviewOpen: boolean;
  settingsOpen: boolean;
  onfirstrun: () => void;
  onfleet: () => void;
  onagents: () => void;
  onreview: () => void;
  onsessions: () => void;
  onsettings: () => void;
}

let {
  running,
  firstRunOpen,
  firstRunEnabled,
  fleetOpen,
  agentsOpen,
  reviewOpen,
  settingsOpen,
  onfirstrun,
  onfleet,
  onagents,
  onreview,
  onsessions,
  onsettings,
}: Props = $props();

const { t } = useLocale();
</script>

<Rail label={t("rail.label")}>
  <RailItem
    glyph={MessageSquare}
    label={t("rail.sessions")}
    active={!firstRunOpen && !fleetOpen && !agentsOpen && !reviewOpen && !settingsOpen}
    count={running}
    onclick={onsessions}
  />
  <RailItem glyph={FilePen} label={t("rail.review")} active={reviewOpen} onclick={onreview} />
  <RailItem glyph={LayoutGrid} label={t("rail.fleet")} active={fleetOpen} onclick={onfleet} />
  <RailItem glyph={Bot} label={t("rail.agents")} active={agentsOpen} onclick={onagents} />
  {#snippet footer()}
    <RailItem
      glyph={Compass}
      label={t("rail.firstRun")}
      active={firstRunOpen}
      disabled={!firstRunEnabled}
      onclick={onfirstrun}
    />
    <RailItem glyph={Settings} label={t("rail.settings")} active={settingsOpen} onclick={onsettings} />
  {/snippet}
</Rail>
