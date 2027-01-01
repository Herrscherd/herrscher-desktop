<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Chip, Icon, IconButton, Monogram, MoveRight, Plus, Segmented, Select, SettingRow, Text } from "../lib/ui";
import { failureText } from "../model/failure";
import type { HostBoard } from "../model/hostBoard";
import { type MovePolicy, movePolicies, projectHostRules, sharedFullPolicy } from "../model/hostPlacement";
import type { HostSetting } from "../model/hostSettings";
import { type FullPolicy, fullPolicies, localHostName, remoteHostsOf } from "../model/hosts";
import { projectMonogram } from "../model/projects";
import { hostGlyph } from "./hostGlyph";

interface Props {
  board: HostBoard;
  frozen: boolean;
  refusalOf: (setting: HostSetting) => string | undefined;
  ondefault: (host: string) => void;
  onrule: () => void;
  onfull: (policy: FullPolicy) => void;
  onmove: (policy: MovePolicy) => void;
}

let { board, frozen, refusalOf, ondefault, onrule, onfull, onmove }: Props = $props();

const { t } = useLocale();
const placement = $derived(board.placement?.ok ? board.placement.value : null);
const defaultHost = $derived(placement?.defaultHost || localHostName);
const rules = $derived(board.projects.ok ? projectHostRules(board.projects.value) : []);
const shared = $derived(sharedFullPolicy(remoteHostsOf(board.hosts)));
const defaultProblem = $derived(
  refusalOf("defaultHost") ??
    (board.placement !== null && !board.placement.ok ? failureText(board.placement.failure, t) : undefined),
);
const ruleProblem = $derived(
  refusalOf("rule") ?? (board.projects.ok ? undefined : failureText(board.projects.failure, t)),
);
</script>

<Card bare clip fid="hosts-placement">
  <SettingRow wrap title={t("hosts.default.title")} description={t("hosts.default.what")} problem={defaultProblem} problemId="hosts-default-problem">
    {#snippet control()}
      <Select
        framed
        leading="body"
        width="var(--size-180)"
        label={t("hosts.default.title")}
        disabled={frozen}
        groups={[{ label: null, options: board.hosts.map((host) => ({ value: host.name, label: host.name })) }]}
        bind:value={() => defaultHost, (host) => ondefault(host)}
      >
        {#snippet icon()}
          <Icon glyph={hostGlyph(board.hosts.find((host) => host.name === defaultHost))} size={13} />
        {/snippet}
      </Select>
    {/snippet}
  </SettingRow>
  <SettingRow wrap divided title={t("hosts.rules.title")} description={t("hosts.rules.what")} problem={ruleProblem} problemId="hosts-rule-problem">
    {#snippet control()}
      {#each rules as rule (rule.project.name)}
        <Chip height="var(--space-22)" padding="0 var(--space-7)" title={t("hosts.rules.one", { project: rule.project.name, host: rule.host })}>
          <Monogram letter={projectMonogram(rule.project)} size="mini" tone="project" />
          <Icon glyph={MoveRight} size={11} tone="di" />
          <Text size="xs" tone="title">{rule.host}</Text>
        </Chip>
      {/each}
      <IconButton glyph={Plus} size="sm" glyphSize={13} label={t("hosts.rules.add")} disabled={frozen} onclick={onrule} />
    {/snippet}
  </SettingRow>
  <SettingRow wrap divided title={t("hosts.policy.title")} description={t("hosts.policy.intro")} problem={refusalOf("whenFull")} problemId="hosts-full-problem">
    {#snippet control()}
      <Select
        framed
        leading="body"
        width="var(--size-210)"
        label={t("hosts.policy.title")}
        disabled={frozen}
        groups={[{
          label: null,
          options: [
            ...(shared === null ? [{ value: "", label: t("hosts.policy.mixed") }] : []),
            ...fullPolicies.map((value) => ({ value, label: t(`hosts.policy.${value}`) })),
          ],
        }]}
        bind:value={() => shared ?? "", (policy) => { const chosen = fullPolicies.find((value) => value === policy); if (chosen !== undefined) { onfull(chosen); } }}
      />
    {/snippet}
  </SettingRow>
  <SettingRow wrap divided title={t("hosts.move.title")} description={t("hosts.move.intro")} problem={refusalOf("move")} problemId="hosts-move-problem">
    {#snippet control()}
      <Segmented
        label={t("hosts.move.title")}
        disabled={frozen}
        options={movePolicies.map((value) => ({ value, label: t(`hosts.move.${value}`) }))}
        value={placement?.move ?? undefined}
        onselect={onmove}
      />
    {/snippet}
  </SettingRow>
</Card>
