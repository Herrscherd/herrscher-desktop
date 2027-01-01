<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Code, Download, Icon, Stack, Text } from "../lib/ui";
import type { FoundSkill } from "../model/skillSources";
import { foundParts } from "../model/skillView";

interface Props {
  found: readonly FoundSkill[];
  onreview: () => void;
}

let { found, onreview }: Props = $props();

const { language, t } = useLocale();
const parts = $derived(foundParts(found, language, t));
</script>

<Card row paddingCss="var(--space-10) var(--space-14)" gapCss="var(--space-12)" fid="skill-found">
  <Icon glyph={Download} size={15} tone="title" />
  <Stack direction="column" grow>
    <Text as="p" size="md" tone="title" wrap="words">{#each parts as part, index (index)}{#if part.kind === "root"}<Code>{part.text}</Code>{:else if part.kind === "skill"}<Text size="md" tone="fg">{part.text}</Text>{:else}{part.text}{/if}{/each}</Text>
  </Stack>
  <Button variant="outline" size="sm" onclick={onreview}>{t("skills.found.review")}</Button>
</Card>
