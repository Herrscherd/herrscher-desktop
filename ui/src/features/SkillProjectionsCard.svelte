<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Chip, LogoTile, readableInk, Stack, Text } from "../lib/ui";
import type { SkillProjection } from "../model/skillSources";

interface Props {
  projections: readonly SkillProjection[];
}

let { projections }: Props = $props();

const { t } = useLocale();
const tones = { native: "ok", relayed: "info" } as const;
</script>

<Card bare clip fid="skill-projections">
  {#snippet header()}
    <Text size="md" weight={500} tone="fg" grow>{t("skills.projections.title")}</Text>
    <Text size="xs" tone="di" weight={400}>{t("skills.projections.note")}</Text>
  {/snippet}
  <Stack direction="column">
    {#each projections as { provider, name, initials, color, mode } (provider)}
      <Stack direction="row" gap={2} align="center" minHeight="var(--size-36)" paddingCss="var(--space-2) var(--space-14)" divided>
        <LogoTile size={20} well="strong" ink={readableInk(color) || undefined}><Text fontSize="var(--fs-9)" color="currentColor" weight={600} tracking="loose">{initials}</Text></LogoTile>
        <Stack direction="column" grow>
          <Text size="md" tone="fg" lineHeight="1.25" truncate>{name}</Text>
          <Text fontSize="var(--fs-10-5)" tone="di" mono lineHeight="1.25" wrap="words">{t(`skills.projections.how.${mode}`)}</Text>
        </Stack>
        <Chip tone={tones[mode]} size="xs">{t(`skills.projections.mode.${mode}`)}</Chip>
      </Stack>
    {/each}
  </Stack>
</Card>
