<script lang="ts">
import { useLocale } from "../i18n/context";
import { Compass, LayoutGrid, MessageSquare, Monitor, Rail, RailItem } from "../lib/ui";

interface Props {
  running: number;
  firstRunOpen: boolean;
  firstRunEnabled: boolean;
  fleetOpen: boolean;
  systemOpen: boolean;
  onfirstrun: () => void;
  onfleet: () => void;
  onsystem: () => void;
  onsessions: () => void;
}

let { running, firstRunOpen, firstRunEnabled, fleetOpen, systemOpen, onfirstrun, onfleet, onsystem, onsessions }: Props = $props();

const { t } = useLocale();
</script>

<Rail label={t("rail.label")}>
  <RailItem
    glyph={MessageSquare}
    label={t("rail.sessions")}
    active={!firstRunOpen && !fleetOpen && !systemOpen}
    count={running}
    onclick={onsessions}
  />
  <RailItem glyph={LayoutGrid} label={t("rail.fleet")} active={fleetOpen} onclick={onfleet} />
  <RailItem glyph={Monitor} label={t("rail.system")} active={systemOpen} onclick={onsystem} />
  {#snippet footer()}
    <RailItem
      glyph={Compass}
      label={t("rail.firstRun")}
      active={firstRunOpen}
      disabled={!firstRunEnabled}
      onclick={onfirstrun}
    />
  {/snippet}
</Rail>
