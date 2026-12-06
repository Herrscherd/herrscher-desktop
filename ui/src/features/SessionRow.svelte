<script lang="ts">
import { useLocale } from "../i18n/context";
import { Badge, Dot, GitPullRequest, Icon, ListItem, Spacer, Stack, Text } from "../lib/ui";
import { initials, type Session } from "../model/sessions";
import { statusLook } from "./status";

interface Props {
  session: Session;
  active: boolean;
  onselect: (name: string) => void;
}

let { session, active, onselect }: Props = $props();

const { t } = useLocale();
const look = $derived(statusLook[session.status]);
const dotTone = $derived(look.tone === "neutral" ? "idle" : look.tone);
const project = $derived(session.project === "" ? t("session.noProject") : session.project);
const title = $derived(session.task === "" ? session.name : session.task);
const pullRequestTone = $derived(
  session.pullRequest?.state === "open" ? "ok" : session.pullRequest?.state === "merged" ? "agent" : "di",
);
</script>

<ListItem {active} onclick={() => onselect(session.name)}>
  <Stack direction="row" gap={2} align="center">
    <Badge text={initials(project)} />
    <Text size="xs" tone="di" truncate>{project}</Text>
    <Spacer />
    <Dot tone={dotTone} label={t(look.label)} />
  </Stack>
  <Text tone={active ? "fg" : "title"} weight={active ? 500 : 400} truncate>{title}</Text>
  <Stack direction="row" gap={2} align="center">
    <Text size="xs" tone="di" mono truncate>{session.worktree}</Text>
    <Spacer />
    {#if session.pullRequest}
      <Icon glyph={GitPullRequest} size={12} tone={pullRequestTone} />
      <Text size="xs" tone="di" numeric>#{session.pullRequest.number}</Text>
    {/if}
  </Stack>
</ListItem>
