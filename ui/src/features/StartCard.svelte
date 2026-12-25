<script lang="ts">
import type { Snippet } from "svelte";
import { Button, Stack, Text } from "../lib/ui";

interface Props {
  fid?: string;
  title: string;
  detail: string;
  end: string;
  mono?: boolean;
  mark: Snippet;
  onclick: () => void;
}

let { fid, title, detail, end, mono = false, mark, onclick }: Props = $props();
</script>

<Button variant="ghostText" size="menu" {onclick}>
  {@render mark()}
  <Stack direction="column" grow>
    <Text {fid} tone="tx" size="md" lineHeight="1.25" truncate>
      {#if mono}
        <Text tone="tx" mono fontSize="var(--fs-12)" lineHeight="inherit">{title}</Text>
      {:else}
        {title}
      {/if}
    </Text>
    {#if detail !== ""}
      <Text tone="di" size="xs" lineHeight="1.25" truncate>{detail}</Text>
    {/if}
  </Stack>
  {#if end !== ""}
    <Text tone="di" size="xs" numeric>{end}</Text>
  {/if}
</Button>
