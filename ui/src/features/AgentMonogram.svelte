<script lang="ts">
import { Monogram } from "../lib/ui";
import { agentHue } from "../model/agentFields";
import { agentGlyph } from "../model/agents";

interface Props {
  name: string;
  color: string;
  avatar?: string;
  size?: "mini" | "sm" | "xs" | "row" | "md";
  title?: string | undefined;
}

let { name, color, avatar = "", size = "md", title = undefined }: Props = $props();

const hue = $derived(agentHue(color));
const letter = $derived(agentGlyph(name, avatar));
</script>

{#if hue === undefined}
  <Monogram {letter} {size} {title} />
{:else}
  <Monogram {letter} {size} {title} {hue} tint="var(--on-fg)" ring={false} />
{/if}
