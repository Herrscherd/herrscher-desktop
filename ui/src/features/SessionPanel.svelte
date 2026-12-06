<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Button,
  Code,
  Field,
  Fields,
  Icon,
  IconButton,
  Progress,
  SidePanel,
  Spacer,
  Stack,
  Text,
  X,
} from "../lib/ui";
import { pausedReasonKey } from "../model/cap";
import { formatDollars } from "../model/format";
import type { Session } from "../model/sessions";
import { statusIconTone, statusLook } from "./status";

interface Props {
  session: Session;
  subagents: Session[];
  onclose: () => void;
}

let { session, subagents, onclose }: Props = $props();

const { language, t } = useLocale();
const usage = $derived(session.usage);

function pausedReasonLabel(reason: string): string {
  const key = pausedReasonKey(reason);
  return key === null ? reason : t(key);
}
let tab = $state<"session" | "agents">("session");
</script>

<SidePanel label={t("panel.label")}>
  {#snippet header()}
    <Button variant={tab === "session" ? "secondary" : "ghost"} size="sm" onclick={() => (tab = "session")}>
      {t("panel.tabSession")}
    </Button>
    <Button variant={tab === "agents" ? "secondary" : "ghost"} size="sm" onclick={() => (tab = "agents")}>
      {t("panel.tabAgents")}
    </Button>
    <Spacer />
    <IconButton glyph={X} label={t("panel.hide")} size="sm" onclick={onclose} />
  {/snippet}
  {#if tab === "session"}
    <Fields title={t("panel.session")}>
      {#if usage && usage.pausedReason !== ""}
        <Field term={t("panel.pausedReason")}><Text size="md" tone="warn">{pausedReasonLabel(usage.pausedReason)}</Text></Field>
      {/if}
      <Field term={t("panel.agent")}>
        <Text size="md" tone={session.agent === "" ? "di" : "tx"}>{session.agent === "" ? t("session.noAgent") : session.agent}</Text>
      </Field>
      {#if session.worktree !== ""}
        <Field term={t("panel.worktree")}><Code>{session.worktree}</Code></Field>
      {/if}
      {#if usage}
        <Field term={t("panel.cost")}>
          {#if usage.costCap > 0}
            <Text size="md" numeric>
              {t("panel.costOf", { cost: formatDollars(language, usage.cost), cap: formatDollars(language, usage.costCap) })}
            </Text>
            <Progress value={usage.cost / usage.costCap} label={t("panel.budget")} width={60} fill="mu" />
          {:else}
            <Text size="md" numeric>{formatDollars(language, usage.cost)}</Text>
          {/if}
        </Field>
      {/if}
    </Fields>
  {:else}
    <Fields title={t("panel.tabAgents")}>
      {#if subagents.length === 0}
        <Text size="md" tone="di">{t("subagents.none")}</Text>
      {/if}
      {#each subagents as subagent (subagent.name)}
        <Stack direction="row" align="center" gap={2}>
          <Icon glyph={statusLook[subagent.status].glyph} size={12} tone={statusIconTone(subagent.status)} />
          <Text size="md" truncate>{subagent.task === "" ? subagent.name : subagent.task}</Text>
          <Spacer />
          <Text size="xs" tone="di">{t(statusLook[subagent.status].label)}</Text>
        </Stack>
      {/each}
    </Fields>
  {/if}
</SidePanel>
