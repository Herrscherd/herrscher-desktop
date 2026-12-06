<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Button,
  ChevronDown,
  ChevronRight,
  Chip,
  CircleAlert,
  CircleCheck,
  CircleX,
  Code,
  LoaderCircle,
  Spacer,
  Stack,
  Step,
  StepGroup,
  Text,
} from "../lib/ui";
import { formatCost } from "../model/format";
import { stepCount, type ToolEntry, type TurnItem } from "../model/transcript";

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
  {entry.tool}
  {#if entry.detail !== ""}
    <Code>{entry.detail}</Code>
  {/if}
{/snippet}

<Stack gap={2}>
  <Stack direction="row" align="center" gap={2}>
    <Text size="md" weight={500} tone="fg">{agent === "" ? t("session.noAgent") : agent}</Text>
    <Spacer />
    {#if steps > 0}
      <Button
        variant="ghost"
        size="sm"
        iconEnd={stepsOpen ? ChevronDown : ChevronRight}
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
              <Step glyph={LoaderCircle} spin>{@render toolLabel(entry)}</Step>
            {:else if entry.state === "succeeded"}
              <Step glyph={CircleCheck} tone="ok">{@render toolLabel(entry)}</Step>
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
              <Text size="xs" tone="di" numeric>{formatCost(language, item.entry.cost)}</Text>
            {/if}
          </Stack>
        {/if}
      </Stack>
    {/if}
  {/each}
</Stack>
