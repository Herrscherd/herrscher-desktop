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
  LoaderCircle,
  Spacer,
  Stack,
  Step,
  StepGroup,
  StreamCursor,
  Text,
} from "../lib/ui";
import { formatDollars } from "../model/format";
import { stepClock } from "../model/time";
import { activeStep, stepCount, type ToolEntry, type TurnItem } from "../model/transcript";
import { toolLook, toolVerb } from "./toolLook";

interface Props {
  agent: string;
  items: TurnItem[];
  live: string | null;
  now: number;
}

let { agent, items, live, now }: Props = $props();

const { language, t } = useLocale();
const steps = $derived(stepCount(items));
const activeKey = $derived(activeStep(items, live !== null)?.key ?? null);
let stepsOpen = $state(true);

function elapsedOf(entry: ToolEntry): string {
  return entry.since === null ? "" : stepClock(now - entry.since);
}
</script>

{#snippet toolLabel(entry: ToolEntry, running: boolean)}
  {t(toolVerb(entry.tool, running))}
  {#if entry.detail !== ""}
    <Code>{entry.detail}</Code>
  {/if}
{/snippet}

<Stack gap={2}>
  <Stack direction="row" align="center" gap={2}>
    <Icon glyph={Bot} size={16} tone="agent" />
    <Text size="md" weight={600} tone="fg">{agent === "" ? t("session.noAgent") : agent}</Text>
    {#if live !== null}
      <Chip tone="info" icon={LoaderCircle} spin>{live}</Chip>
    {/if}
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
            {#if entry.key === activeKey}
              <Step glyph={LoaderCircle} tone="info" spin>
                {@render toolLabel(entry, true)}
                {#snippet aside()}{elapsedOf(entry)}{/snippet}
              </Step>
            {:else if entry.state === "failed"}
              <Step glyph={CircleX} tone="err">
                {@render toolLabel(entry, false)}
                {#snippet aside()}{entry.error}{/snippet}
              </Step>
            {:else}
              <Step glyph={toolLook(entry.tool).glyph}>{@render toolLabel(entry, false)}</Step>
            {/if}
          {/each}
        </StepGroup>
      {/if}
    {:else}
      <Stack gap={2}>
        <Text size="reply" wrap="pre" tone="tx">{item.entry.text}{#if !item.entry.done}<StreamCursor />{/if}</Text>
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

