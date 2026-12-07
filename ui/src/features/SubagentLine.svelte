<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import { Icon, Spacer, Stack, Text } from "../lib/ui";
import type { SessionStatus } from "../model/sessions";
import { statusIconTone, statusLook } from "./status";

interface Props {
  name: string;
  task: string;
  status: SessionStatus;
  trailing?: Snippet;
}

let { name, task, status, trailing }: Props = $props();
const { t } = useLocale();
</script>

<Stack direction="row" align="center" gap={2}>
  <Icon glyph={statusLook[status].glyph} size={12} tone={statusIconTone(status)} />
  <Text size="md" truncate>{task === "" ? name : task}</Text>
  <Spacer />
  <Text size="xs" tone="di">{t(statusLook[status].label)}</Text>
  {@render trailing?.()}
</Stack>
