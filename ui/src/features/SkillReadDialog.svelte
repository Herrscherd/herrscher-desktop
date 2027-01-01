<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Dialog, Preformatted, Spacer, Stack, Text } from "../lib/ui";
import type { SkillSheet } from "../model/skillLibrary";

interface Props {
  title: string;
  sheet: SkillSheet;
  onclose: () => void;
}

let { title, sheet, onclose }: Props = $props();

const { t } = useLocale();
</script>

<Dialog {title} closeLabel={t("hosts.dialog.close")} {onclose}>
  <Stack gapCss="var(--space-12)">
    {#if sheet.description !== ""}
      <Text as="p" size="sm" tone="mu" wrap="words">{sheet.description}</Text>
    {/if}
    <Preformatted text={sheet.body} />
    {#if sheet.files.length > 0}
      <Stack direction="column" gap={1}>
        <Text size="sm" tone="mu">{t("skills.files")}</Text>
        {#each sheet.files as file (file)}
          <Text size="sm" tone="tx" mono wrap="anywhere">{file}</Text>
        {/each}
      </Stack>
    {/if}
  </Stack>
  {#snippet footer()}
    <Spacer />
    <Button variant="outline" size="sm" onclick={onclose}>{t("hosts.dialog.close")}</Button>
  {/snippet}
</Dialog>
