<script lang="ts">
import { useLocale } from "../i18n/context";
import { Icon, Indent, ListItem, Stack, Text } from "../lib/ui";
import { pausedReasonLabel } from "../model/cap";
import { lineageTone, titleOf } from "../model/lineage";
import type { Session } from "../model/sessions";
import { statusLook } from "./status";

interface Props {
  session: Session;
  depth: number;
  active: boolean;
  onselect: (name: string) => void;
}

let { session, depth, active, onselect }: Props = $props();
const { t } = useLocale();
const look = $derived(statusLook[session.status]);
const pausedReason = $derived(session.usage?.pausedReason ?? "");
</script>

<Indent {depth}>
  <ListItem {active} onclick={() => onselect(session.name)}>
    <Stack direction="row" align="center" gap={2}>
      <Icon glyph={look.glyph} size={12} tone={lineageTone(session.status)} label={t(look.label)} />
      <Text tone={active ? "fg" : "title"} weight={active ? 500 : 400} truncate>{titleOf(session)}</Text>
    </Stack>
    {#if session.status === "paused" && pausedReason !== ""}
      <Text size="xs" tone="warn" truncate>{pausedReasonLabel(pausedReason, t)}</Text>
    {/if}
  </ListItem>
</Indent>
