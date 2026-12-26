<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, Inset, readableInk, Stack, Text } from "../lib/ui";
import type { AgentValues } from "../model/agentFields";
import { clockOfDay } from "../model/time";
import AgentMonogram from "./AgentMonogram.svelte";

interface Props {
  values: AgentValues;
}

let { values }: Props = $props();

const { language, t } = useLocale();
const sentAt = clockOfDay(Date.now(), language);
</script>

<Inset tone="card">
  <AgentMonogram name={values.name} color={values.color} avatar={values.avatar} frame={values.avatarFrame} size={32} />
  <Stack direction="column" grow>
    <Stack direction="row" align="center" gap={1}>
      <Text fontSize="var(--fs-12-5)" lineHeight="1.4" weight={600} tone="fg" color={readableInk(values.color)}>{values.name}</Text>
      <Chip tone="info" size="mini">{t("agents.side.app")}</Chip>
      <Text size="xs" tone="di" lineHeight="1.4">{sentAt}</Text>
    </Stack>
    <Text size="sm" tone="tx" lineHeight="1.4">{t("agents.side.sample")}</Text>
  </Stack>
</Inset>
