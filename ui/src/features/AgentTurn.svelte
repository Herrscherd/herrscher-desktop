<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Bot,
  Button,
  ChevronDown,
  ChevronRight,
  Chip,
  CircleAlert,
  CircleX,
  Code,
  Icon,
  Spacer,
  Stack,
  Step,
  StepGroup,
  Text,
} from "../lib/ui";
import { formatDollars } from "../model/format";
import { stepCount, type ToolEntry, type TurnItem } from "../model/transcript";
import { toolLook } from "./toolLook";

interface Props {
  agent: string;
  items: TurnItem[];
}

let { agent, items }: Props = $props();

const { language, t } = useLocale();
const steps = $derived(stepCount(items));
let stepsOpen = $state(true);
</script>

{#snippet toolLabel(entry: ToolEntry)}
  {t(toolLook(entry.tool).verb)}
  {#if entry.detail !== ""}
    <Code>{entry.detail}</Code>
  {/if}
{/snippet}

<Stack gap={2}>
  <Stack direction="row" align="center" gap={2}>
    <Icon glyph={Bot} size={16} tone="agent" />
    <Text size="md" weight={600} tone="fg">{agent === "" ? t("session.noAgent") : agent}</Text>
    <Spacer />
    {#if steps > 0}
      <Button
        variant="ghost"
        size="sm"
        icon={stepsOpen ? ChevronDown : ChevronRight}
        onclick={() => (stepsOpen = !stepsOpen)}
      >
        {steps === 1 ? t("turn.stepOne") : t("turn.steps", { count: steps })}
      </Button>
    {/if}
  </Stack>
  {#each items as item (item.key)}
    {#if item.kind === "steps"}
      {#if stepsOpen}
        <StepGroup>
          {#each item.entries as entry (entry.key)}
            {#if entry.state === "started"}
              <Step glyph={toolLook(entry.tool).glyph} tone="info">{@render toolLabel(entry)}</Step>
            {:else if entry.state === "succeeded"}
              <Step glyph={toolLook(entry.tool).glyph}>{@render toolLabel(entry)}</Step>
            {:else}
              <Step glyph={CircleX} tone="err">
                {@render toolLabel(entry)}
                {#snippet aside()}{entry.error}{/snippet}
              </Step>
            {/if}
          {/each}
        </StepGroup>
      {/if}
    {:else}
      <Stack gap={2}>
        <Text size="reply" wrap="pre" tone="tx">{item.entry.text}</Text>
        {#if item.entry.done}
          <Stack direction="row" gap={2} align="center">
            {#if item.entry.outcome !== "completed"}
              <Chip tone={item.entry.outcome === "failed" ? "err" : "warn"} icon={CircleAlert}>
                {t(`outcome.${item.entry.outcome}`)}
              </Chip>
            {/if}
            {#if item.entry.cost > 0}
              <Text size="xs" tone="di" numeric>{formatDollars(language, item.entry.cost)}</Text>
            {/if}
          </Stack>
        {/if}
      </Stack>
    {/if}
  {/each}
</Stack>
