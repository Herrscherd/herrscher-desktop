<script lang="ts">
import { useLocale } from "../i18n/context";
import { Compass, LayoutGrid, MessageSquare, Rail, RailItem } from "../lib/ui";

interface Props {
  running: number;
  firstRunOpen: boolean;
  firstRunEnabled: boolean;
  fleetOpen: boolean;
  onfirstrun: () => void;
  onfleet: () => void;
  onsessions: () => void;
}

let { running, firstRunOpen, firstRunEnabled, fleetOpen, onfirstrun, onfleet, onsessions }: Props = $props();

const { t } = useLocale();
</script>

<Rail label={t("rail.label")}>
  <RailItem
    glyph={MessageSquare}
    label={t("rail.sessions")}
    active={!firstRunOpen && !fleetOpen}
    count={running}
    onclick={onsessions}
  />
  <RailItem glyph={LayoutGrid} label={t("rail.fleet")} active={fleetOpen} onclick={onfleet} />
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
