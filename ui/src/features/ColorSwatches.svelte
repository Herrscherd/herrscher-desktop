<script lang="ts">
import { useLocale } from "../i18n/context";
import { Separator, Stack, Swatch } from "../lib/ui";
import { sameColor, type TakenColor } from "../model/agentFields";
import { agentInitial } from "../model/agents";

interface Props {
  taken: readonly TakenColor[];
  choices: readonly string[];
  value: string;
  disabled?: boolean;
  onpick: (color: string) => void;
}

let { taken, choices, value, disabled = false, onpick }: Props = $props();

const { t } = useLocale();
</script>

<Stack direction="row" gapCss="var(--space-6)" align="center" wrap>
  {#each taken as swatch (swatch.color)}
    <Swatch
      label={t("agents.color.taken", { name: swatch.owner })}
      color={swatch.color}
      initial={agentInitial(swatch.owner)}
      taken
    />
  {/each}
  {#if taken.length > 0}
    <Separator orientation="vertical" length={18} strong />
  {/if}
  {#each choices as color (color)}
    <Swatch
      label={color}
      {color}
      on={sameColor(value, color)}
      {disabled}
      onpick={() => onpick(color)}
    />
  {/each}
</Stack>
