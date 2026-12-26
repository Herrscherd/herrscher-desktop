<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Check, Chip, type PortraitSize, Separator, Spacer, Stack, Text } from "../lib/ui";
import type { AgentValues } from "../model/agentFields";
import AgentMonogram from "./AgentMonogram.svelte";

interface Props {
  values: AgentValues;
  pixelGrid: number | null;
}

let { values, pixelGrid }: Props = $props();

const { t } = useLocale();
const smallest = 16;
const renders: readonly { size: PortraitSize; label: MessageKey }[] = [
  { size: 64, label: "agents.avatar.sizeCard" },
  { size: 32, label: "agents.avatar.sizeThread" },
  { size: 20, label: "agents.avatar.sizeBar" },
  { size: smallest, label: "agents.avatar.sizeTab" },
];
</script>

<Stack direction="column" wash="foot">
  <Separator />
  <Stack direction="row" align="center" gapCss="var(--space-18)" paddingCss="var(--space-10) var(--space-14)" wrap>
    <Text size="xs" weight={500} tone="di">{t("agents.image.renders")}</Text>
    {#each renders as render (render.size)}
      <Stack direction="row" align="center" gap={2}>
        <AgentMonogram name={values.name} color={values.color} avatar={values.avatar} frame={values.avatarFrame} size={render.size} />
        <Text size="xs" tone="di">{t(render.label)}</Text>
      </Stack>
    {/each}
    <Spacer />
    {#if pixelGrid !== null && pixelGrid <= smallest}
      <Chip tone="ok" size="xs" icon={Check} iconSize={11}>{t("agents.image.readable", { size: smallest })}</Chip>
    {/if}
  </Stack>
</Stack>
