<script lang="ts">
import { useLocale } from "../i18n/context";
import { Badge, Dot, GitPullRequest, Icon, ListItem, Spacer, Stack, Text } from "../lib/ui";
import { formatCost } from "../model/format";
import { initials, type Session } from "../model/sessions";
import { statusLook } from "./status";

interface Props {
  session: Session;
  active: boolean;
  onselect: (name: string) => void;
}

let { session, active, onselect }: Props = $props();

const { language, t } = useLocale();
const look = $derived(statusLook[session.status]);
const dotTone = $derived(look.tone === "neutral" ? "idle" : look.tone);
const project = $derived(session.project === "" ? t("session.noProject") : session.project);
</script>

<ListItem {active} onclick={() => onselect(session.name)}>
  <Stack gap={1}>
    <Stack direction="row" gap={2} align="center">
      <Badge text={initials(project)} />
      <Text size="xs" tone="di" truncate>{project}</Text>
      <Spacer />
      <Dot tone={dotTone} label={t(look.label)} />
    </Stack>
    <Text tone={active ? "fg" : "tx"} weight={active ? 500 : 400} truncate>{session.name}</Text>
    <Stack direction="row" gap={2} align="center">
      <Text size="xs" tone="di" truncate>{session.agent === "" ? t("session.noAgent") : session.agent}</Text>
      {#if session.pullRequest}
        <Stack direction="row" gap={1} align="center">
          <Icon glyph={GitPullRequest} size={12} tone="di" />
          <Text size="xs" tone="di" numeric>{session.pullRequest.number}</Text>
        </Stack>
      {/if}
      <Spacer />
      {#if session.usage && session.usage.cost > 0}
        <Text size="xs" tone="di" numeric>{formatCost(language, session.usage.cost)}</Text>
      {/if}
    </Stack>
  </Stack>
</ListItem>
