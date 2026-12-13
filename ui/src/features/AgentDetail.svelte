<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  BrandMark,
  Field,
  Fields,
  ListItem,
  Monogram,
  Notice,
  SidePanel,
  Stack,
  Tabs,
  Text,
} from "../lib/ui";
import { brandOf } from "../model/agentPresentation";
import {
  type AgentProfile,
  loadAgentProfile,
  replyKey,
  type SwitchState,
  switchKeys,
} from "../model/agentProfile";
import { agentInitial } from "../model/agents";
import type { Session } from "../model/sessions";
import SoulEditor from "./SoulEditor.svelte";

interface Props {
  name: string;
  sessions: Session[];
  onopen: (name: string) => void;
}

type Tab = "profile" | "soul" | "sessions";
type Load =
  | { state: "loading" }
  | { state: "ready"; profile: AgentProfile }
  | { state: "failed"; failure: Failure };

let { name, sessions, onopen }: Props = $props();

const { language, t } = useLocale();
let tab = $state<Tab>("profile");
let load = $state<Load>({ state: "loading" });
let revision = $state(0);

const tabs = $derived.by((): { id: Tab; label: string; count?: number }[] => [
  { id: "profile", label: t("agents.tab.profile") },
  { id: "soul", label: t("agents.tab.soul") },
  { id: "sessions", label: t("agents.tab.sessions"), count: sessions.length },
]);

$effect(() => {
  const target = name;
  void revision;
  load = { state: "loading" };
  let stale = false;
  void loadAgentProfile(target, language).then((outcome) => {
    if (!stale) {
      load = outcome.ok
        ? { state: "ready", profile: outcome.profile }
        : { state: "failed", failure: outcome.failure };
    }
  });
  return () => {
    stale = true;
  };
});

const engineMark = $derived(load.state === "ready" ? brandOf(load.profile.backend) : null);

function replyLabel(rule: string): string {
  const key = replyKey(rule);
  return key === null ? rule : t(key);
}

function switchLabel(state: SwitchState): string {
  return t(switchKeys[state]);
}

function reload() {
  revision += 1;
}
</script>

<Stack direction="row" align="stretch" grow>
  <Stack direction="column" grow>
    <Stack direction="row" gap={2} align="center">
      <Monogram letter={agentInitial(name)} />
      <Text as="h2" size="md" weight={600}>{name}</Text>
      <Text size="xs" tone="di" numeric>
        {t(sessions.length === 1 ? "agents.sessionCount.one" : "agents.sessionCount.many", { count: sessions.length })}
      </Text>
    </Stack>
    <Tabs
      id="agent-detail"
      label={t("agents.tabsLabel")}
      variant="underline"
      {tabs}
      active={tab}
      onselect={(next) => {
        tab = next;
      }}
    >
      {#if tab === "sessions"}
        {#if sessions.length === 0}
          <Text tone="di">{t("agents.sessionsEmpty")}</Text>
        {:else}
          <Stack direction="column" gap={1}>
            {#each sessions as session (session.name)}
              <ListItem onclick={() => onopen(session.name)}>
                <Text tone="fg" size="sm" truncate>{session.name}</Text>
                {#if session.task !== ""}
                  <Text size="xs" tone="di" truncate>{session.task}</Text>
                {/if}
              </ListItem>
            {/each}
          </Stack>
        {/if}
      {:else if load.state === "loading"}
        <Text tone="di">{t("agents.loading")}</Text>
      {:else if load.state === "failed"}
        <Notice
          lead={t(`failure.${load.failure.code}`)}
          detail={load.failure.detail === "" ? t("daemon.noDetail") : load.failure.detail}
        />
      {:else if tab === "profile"}
        <Stack direction="column" gap={4}>
          <Fields title={t("agents.section.identity")}>
            <Field term={t("agents.field.name")}>
              <Text tone="tx">{load.profile.name}</Text>
            </Field>
            <Field term={t("agents.field.tags")}>
              <Text tone="tx">{load.profile.tags.length === 0 ? t("agents.notSet") : load.profile.tags.join(", ")}</Text>
            </Field>
            <Field term={t("agents.field.backend")}>
              <Text tone="tx">{load.profile.backend === "" ? t("agents.notSet") : load.profile.backend}</Text>
            </Field>
          </Fields>
          <Fields title={t("agents.section.behavior")}>
            <Field term={t("agents.field.reply")}>
              <Text tone="tx">{replyLabel(load.profile.reply)}</Text>
            </Field>
            <Field term={t("agents.field.contextDelta")}>
              <Text tone="tx">{switchLabel(load.profile.contextDelta)}</Text>
            </Field>
            <Field term={t("agents.field.stablePrefix")}>
              <Text tone="tx">{switchLabel(load.profile.stablePrefix)}</Text>
            </Field>
          </Fields>
        </Stack>
      {:else}
        <SoulEditor name={load.profile.name} soul={load.profile.soul} onsaved={reload} />
      {/if}
    </Tabs>
  </Stack>
  {#if load.state === "ready"}
    <SidePanel label={t("agents.side.engine")}>
      <Stack direction="column" gap={2} padding={3}>
        <Text size="xs" tone="di" weight={500}>{t("agents.side.engine")}</Text>
        <Stack direction="row" gap={2} align="center">
          <Text size="sm" tone="di" width="92px">{t("agents.side.provider")}</Text>
          {#if engineMark !== null}
            <BrandMark mark={engineMark} size={12} decorative />
          {/if}
          <Text size="sm" tone="mu">{load.profile.backend === "" ? t("agents.notSet") : load.profile.backend}</Text>
        </Stack>
      </Stack>
    </SidePanel>
  {/if}
</Stack>
