<script lang="ts">
import { useLocale } from "../i18n/context";
import { MessageSquare, Plug, Rail, RailItem, Unplug } from "../lib/ui";
import type { Connection } from "../model/workspace.svelte";

interface Props {
  connection: Connection;
  running: number;
  onreconnect: () => void;
}

let { connection, running, onreconnect }: Props = $props();

const { t } = useLocale();
</script>

<Rail label={t("rail.label")}>
  <RailItem glyph={MessageSquare} label={t("rail.sessions")} active count={running} />
  {#snippet footer()}
    <RailItem
      glyph={connection.state === "offline" ? Unplug : Plug}
      label={connection.state === "offline" ? t("daemon.retry") : t(`daemon.${connection.state}`)}
      onclick={onreconnect}
    />
  {/snippet}
</Rail>
