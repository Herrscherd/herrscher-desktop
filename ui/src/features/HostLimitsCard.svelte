<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Chip, Select, SettingRow, Switch, TextField } from "../lib/ui";
import { DraftText } from "../model/draftText.svelte";
import { formatMemory } from "../model/format";
import { type HostLimitChange, killedToolPolicies } from "../model/hostLimits";
import type { HostSetting } from "../model/hostSettings";
import type { HostRow } from "../model/hosts";

interface Props {
  host: HostRow;
  frozen: boolean;
  refusalOf: (setting: HostSetting) => string | undefined;
  onsessions: (typed: string) => Promise<boolean>;
  ontoolmemory: (typed: string) => Promise<boolean>;
  onlimit: (change: HostLimitChange) => void;
}

let { host, frozen, refusalOf, onsessions, ontoolmemory, onlimit }: Props = $props();

const { language, t } = useLocale();
const limits = $derived(host.limits);
const sessions = new DraftText(
  () => (host.maxSessions > 0 ? String(host.maxSessions) : ""),
  (typed) => onsessions(typed),
);
const toolMemory = new DraftText(
  () => (limits?.toolMemoryBytes ? formatMemory(language, limits.toolMemoryBytes) : ""),
  (typed) => ontoolmemory(typed),
);
const running = $derived(
  host.sessions === null
    ? ""
    : host.local
      ? t("hosts.cap.runningHere", { count: host.sessions })
      : t("hosts.cap.running", { count: host.sessions, name: host.name }),
);
</script>

<Card bare clip fid="hosts-limits">
  <SettingRow wrap title={t("hosts.cap.label")} description={running} problem={refusalOf("sessions")} problemId="hosts-sessions-problem">
    {#snippet control()}
      <TextField
        airy
        raised
        inset="var(--space-9)"
        width="var(--size-64)"
        inputmode="decimal"
        label={t("hosts.cap.label")}
        placeholder={t("hosts.cap.none")}
        readonly={frozen}
        invalid={refusalOf("sessions") !== undefined}
        describedby="hosts-sessions-problem"
        bind:value={sessions.text}
        onblur={() => void sessions.commit()}
      />
    {/snippet}
  </SettingRow>
  <SettingRow wrap divided title={t("hosts.toolMemory.title")} description={t("hosts.toolMemory.what")} problem={refusalOf("toolMemory")} problemId="hosts-tool-memory-problem">
    {#snippet control()}
      {#each limits?.projects ?? [] as { project, memoryBytes } (project)}
        <Chip mono height="var(--space-22)">{project} {formatMemory(language, memoryBytes)}</Chip>
      {/each}
      <TextField
        airy
        tabular
        inset="var(--space-9)"
        width="var(--size-72)"
        label={t("hosts.toolMemory.title")}
        placeholder={t("hosts.cap.none")}
        readonly={frozen}
        invalid={refusalOf("toolMemory") !== undefined}
        describedby="hosts-tool-memory-problem"
        bind:value={toolMemory.text}
        onblur={() => void toolMemory.commit()}
      />
    {/snippet}
  </SettingRow>
  <SettingRow divided title={t("hosts.heavyTool.title")} description={t("hosts.heavyTool.what")} problem={refusalOf("oneHeavyTool")} problemId="hosts-heavy-tool-problem">
    {#snippet control()}
      <Switch
        label={t("hosts.heavyTool.title")}
        disabled={frozen}
        bind:checked={() => limits?.oneHeavyTool === true, (on) => onlimit({ limit: "oneHeavyTool", on })}
      />
    {/snippet}
  </SettingRow>
  <SettingRow wrap divided title={t("hosts.killed.title")} description={limits?.onKilled === "warn" ? t("hosts.killed.what") : ""} problem={refusalOf("onKilled")} problemId="hosts-killed-problem">
    {#snippet control()}
      <Select
        framed
        leading="body"
        width="var(--size-210)"
        label={t("hosts.killed.title")}
        disabled={frozen}
        groups={[{
          label: null,
          options: [
            ...(limits?.onKilled ? [] : [{ value: "", label: t("hosts.killed.unset") }]),
            ...killedToolPolicies.map((value) => ({ value, label: t(`hosts.killed.${value}`) })),
          ],
        }]}
        bind:value={() => limits?.onKilled ?? "", (chosen) => { const policy = killedToolPolicies.find((value) => value === chosen); if (policy !== undefined) { onlimit({ limit: "onKilled", policy }); } }}
      />
    {/snippet}
  </SettingRow>
</Card>
