<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Code, Download, Icon, Stack, Text } from "../lib/ui";
import { discoveredParts } from "../model/discoveredText";
import type { DiscoveredFile } from "../model/mcpBoard";

interface Props {
  files: readonly DiscoveredFile[];
  onreview: () => void;
}

let { files, onreview }: Props = $props();

const { language, t } = useLocale();
const parts = $derived(discoveredParts(files, language, t));
</script>

<Card row paddingCss="var(--space-10) var(--space-14)" gapCss="var(--space-12)" fid="mcp-discovered">
  <Icon glyph={Download} size={15} tone="title" />
  <Stack direction="column" grow>
    <Text as="p" size="md" tone="title" wrap="words">{#each parts as part, index (index)}{#if part.kind === "file"}<Code>{part.text}</Code>{:else if part.kind === "server"}<Text size="md" tone="fg">{part.text}</Text>{:else}{part.text}{/if}{/each}</Text>
  </Stack>
  <Button variant="outline" size="sm" onclick={onreview}>{t("mcp.discovered.review")}</Button>
</Card>
