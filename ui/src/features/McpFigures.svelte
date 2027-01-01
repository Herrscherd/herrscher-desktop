<script lang="ts">
import { joinedClauses } from "../i18n";
import { useLocale } from "../i18n/context";
import { Gauge, Kpi, SquarePlug, Stack, TriangleAlert } from "../lib/ui";
import { compactCount, countedText, type ServerFigures } from "../model/mcpServers";

interface Props {
  figures: ServerFigures;
  agent: string | null;
  weight: number | null;
}

let { figures, agent, weight }: Props = $props();

const { language, t } = useLocale();
const settling = $derived(
  joinedClauses(
    [
      figures.toConnect === 0 ? "" : countedText("mcp.figures.connect", figures.toConnect, language, t),
      figures.failed === 0 ? "" : countedText("mcp.figures.failed", figures.failed, language, t),
    ],
    t,
  ),
);
const weightHint = $derived.by(() => {
  if (agent === null) {
    return undefined;
  }
  return t(weight === null ? "mcp.figures.weightUnread" : "mcp.figures.weightFor", { agent });
});
</script>

<Stack direction="row" gap={3} wrap fid="mcp-figures">
  <Kpi
    label={t("mcp.stats.servers")}
    value={figures.servers}
    hint={countedText("mcp.figures.active", figures.active, language, t)}
    glyph={SquarePlug}
    glyphTone="sage"
    valueSize="figure"
    labelGap
    wrapHint
    basisCss="var(--size-200)"
  />
  <Kpi
    label={t("mcp.stats.attention")}
    value={figures.toConnect + figures.failed}
    hint={settling || t("mcp.figures.settled")}
    glyph={TriangleAlert}
    glyphTone="amber"
    valueSize="figure"
    labelGap
    wrapHint
    basisCss="var(--size-200)"
  />
  <Kpi
    label={t("mcp.stats.weight")}
    value={weight === null ? t("mcp.figures.weightUnknown") : compactCount(language, weight, t)}
    hint={weightHint}
    glyph={Gauge}
    glyphTone="plain"
    valueSize="figure"
    labelGap
    wrapHint
    basisCss="var(--size-200)"
  />
</Stack>
