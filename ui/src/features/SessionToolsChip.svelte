<script lang="ts">
import { joinedClauses } from "../i18n";
import { useLocale } from "../i18n/context";
import { BarTrigger, Popover, SquarePlug } from "../lib/ui";
import type { SessionTools } from "../model/sessionTools.svelte";
import SessionToolsPanel from "./SessionToolsPanel.svelte";

interface Props {
  tools: SessionTools;
  asker: string;
  onmanage: () => void;
  onagent: (agent: string) => void;
}

let { tools, asker, onmanage, onagent }: Props = $props();

const { language, t } = useLocale();
const uid = $props.id();
const panelId = `${uid}-tools`;
const label = $derived.by(() => {
  if (tools.counts === null) {
    return t("mcp.session.chip");
  }
  const { servers, toConnect } = tools.counts;
  const number = new Intl.NumberFormat(language);
  return joinedClauses(
    [
      t("mcp.session.chipCount", { count: number.format(servers) }),
      toConnect === 0 ? "" : t("mcp.session.chipConnect", { count: number.format(toConnect) }),
    ],
    t,
  );
});
</script>

<Popover
  open={tools.open}
  id={panelId}
  fid="session-tools"
  label={t("mcp.session.label")}
  width={420}
  docked
  headless
  padded="roomy"
  onclose={() => tools.close()}
>
  {#snippet trigger()}
    <BarTrigger
      glyph={SquarePlug}
      fid="session-tools-chip"
      tone={(tools.counts?.toConnect ?? 0) > 0 ? "warn" : "mu"}
      expanded={tools.open}
      controls={panelId}
      title={t("mcp.session.label")}
      onclick={() => (tools.open ? tools.close() : tools.show())}
    >
      {label}
    </BarTrigger>
  {/snippet}
  <SessionToolsPanel {tools} {asker} {onmanage} {onagent} />
</Popover>
