<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Chip, Icon, ListItem, Lock, Sidebar, Spacer, Stack, StepMark, Text } from "../lib/ui";
import { type FirstRunStep, firstRunSteps, stepHint, stepState } from "../model/firstRun";
import { type HealthSnapshot, shortVersion } from "../model/health";

interface Props {
  step: FirstRunStep;
  snapshot: HealthSnapshot | null;
  projectCount: number;
  onpick: (step: FirstRunStep) => void;
}

let { step, snapshot, projectCount, onpick }: Props = $props();

const { t } = useLocale();
</script>

<Sidebar label={t("firstRun.label")} headPadding="0 var(--space-14)" fill fid="firstrun-side">
  {#snippet header()}
    <Text fontSize="var(--fs-13-5)" weight={600} tone="fg">{t("firstRun.brand")}</Text>
    {#if snapshot !== null}
      <Chip size="xs">{shortVersion(snapshot.daemon.version)}</Chip>
    {/if}
    <Spacer />
    <Text size="xs" tone="di">{t("firstRun.kicker")}</Text>
  {/snippet}
  <Stack grow scrollY paddingCss="var(--space-12) var(--space-10)" gapCss="var(--space-2)">
    {#each firstRunSteps as item, index (item)}
      {@const state = stepState(item, step, snapshot, projectCount)}
      <ListItem active={item === step} flush roomy onclick={() => onpick(item)}>
        <Stack direction="row" gapCss="var(--space-12)" align="center" fid={`firstrun-step-${item}`}>
          <StepMark {state} number={index + 1} />
          <Stack grow minWidthCss="0">
            <Text size="md" weight={500} tone={state === "todo" ? "mu" : "fg"}>{t(`firstRun.steps.${item}`)}</Text>
            <Text size="caption" tone="di">{stepHint(item, snapshot, t)}</Text>
          </Stack>
        </Stack>
      </ListItem>
    {/each}
  </Stack>
  <Stack paddingCss="0 var(--space-10) var(--space-12)">
    <Card column paddingCss="var(--space-10) var(--space-12)" gapCss="var(--space-4)" fid="firstrun-private">
      <Stack direction="row" align="center" gapCss="var(--space-8)">
        <Icon glyph={Lock} size={13} strokeTone="mu" />
        <Text size="sm" weight={500} tone="fg">{t("firstRun.private.title")}</Text>
      </Stack>
      <Text size="caption" tone="di">{t("firstRun.private.text")}</Text>
    </Card>
  </Stack>
</Sidebar>
