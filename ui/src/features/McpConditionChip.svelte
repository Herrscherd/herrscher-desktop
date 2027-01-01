<script lang="ts">
import { joinedClauses } from "../i18n";
import { useLocale } from "../i18n/context";
import { Chip, CircleCheck, Clock, type IconGlyph, KeyRound, TriangleAlert } from "../lib/ui";
import { countedText, type ServerCondition } from "../model/mcpServers";

interface Props {
  condition: ServerCondition;
  tools: number | null;
  leading?: "default" | "tight";
}

interface Look {
  tone: "neutral" | "ok" | "warn" | "err";
  icon?: IconGlyph;
  outline?: boolean;
}

let { condition, tools, leading = "default" }: Props = $props();

const { language, t } = useLocale();

const looks: Record<ServerCondition, Look> = {
  disabled: { tone: "neutral" },
  failed: { tone: "err", icon: TriangleAlert },
  connect: { tone: "warn", icon: KeyRound },
  onDemand: { tone: "neutral", icon: Clock, outline: true },
  ready: { tone: "ok", icon: CircleCheck },
  connected: { tone: "ok", icon: CircleCheck },
  pending: { tone: "neutral" },
};

const look = $derived(looks[condition]);
const counted = $derived(tools === null ? "" : countedText("mcp.toolCount", tools, language, t));
const label = $derived.by(() => {
  if (condition === "ready") {
    return counted;
  }
  return condition === "onDemand" ? joinedClauses([counted, t("mcp.chip.onDemand")], t) : t(`mcp.chip.${condition}`);
});
</script>

<Chip tone={look.tone} outline={look.outline ?? false} size="xs" icon={look.icon} iconSize={10} {leading}>{label}</Chip>
