<script lang="ts">
import { Stack, Text } from "../lib/ui";
import { type Inline, parseMarkdown } from "../model/blockMarkdown";

interface Props {
  source: string;
}

let { source }: Props = $props();

const blocks = $derived(parseMarkdown(source));

function headingTag(level: 1 | 2 | 3): "h1" | "h2" | "h3" {
  if (level === 1) {
    return "h1";
  }
  return level === 2 ? "h2" : "h3";
}
</script>

{#snippet inlineRuns(inlines: Inline[])}
  {#each inlines as run, index (index)}
    {#if run.kind === "strong"}
      <Text as="strong" weight={600} tone="fg">{run.text}</Text>
    {:else if run.kind === "em"}
      <Text italic>{run.text}</Text>
    {:else if run.kind === "code"}
      <Text mono>{run.text}</Text>
    {:else}
      <Text>{run.text}</Text>
    {/if}
  {/each}
{/snippet}

<Stack gap={2}>
  {#each blocks as block, index (index)}
    {#if block.kind === "heading"}
      <Text as={headingTag(block.level)} size={block.level === 1 ? "lg" : "base"} weight={600} tone="fg">
        {@render inlineRuns(block.inlines)}
      </Text>
    {:else if block.kind === "paragraph"}
      <Text as="p" size="base" tone="fg">
        {@render inlineRuns(block.inlines)}
      </Text>
    {:else}
      <Stack gap={1}>
        {#each block.items as item, itemIndex (itemIndex)}
          <Stack direction="row" gap={2} align="start">
            <Text tone="mu">•</Text>
            <Stack grow>
              <Text tone="fg">
                {@render inlineRuns(item)}
              </Text>
            </Stack>
          </Stack>
        {/each}
      </Stack>
    {/if}
  {/each}
</Stack>
