<script lang="ts">
import { onMount, untrack } from "svelte";
import type { CommandReply, Failure } from "../daemon";
import type { MessageKey, Translate } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  Badge,
  Chip,
  Listbox,
  ListboxHeading,
  ListboxState,
  Palette,
  PaletteHint,
  PaletteNotice,
  PaletteOption,
  PaletteSearch,
  Spacer,
  Text,
} from "../lib/ui";
import type { ScreenActionId } from "../model/actions";
import { builtinShortcutTargets, shortcutKeysOf } from "../model/commandShortcuts";
import { type DaemonVerb, loadDaemonVerbs, verbKey, verbUsage } from "../model/commands";
import { loadIssues, loadSkills } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { detailOrNoDetail, failureLead } from "../model/failure";
import { fixtureOverlay } from "../model/fixtureOverlay";
import type { GatewayCheck } from "../model/gateways";
import type { SessionBadge } from "../model/groups";
import {
  buildPaletteEntries,
  filterPaletteEntries,
  type PaletteChoice,
  type PaletteEntry,
  type PaletteGroup,
  paletteQueryOf,
} from "../model/palette";
import { loadSettingLabels } from "../model/pluginSettings";
import { type ProjectMark, projectMarkOf, projectMonogram } from "../model/projects";
import type { AccountLimits } from "../model/providers";
import type { SettingsGroup } from "../model/registry";
import { type Session, shortTitleOf } from "../model/sessions";
import { offeredSkills } from "../model/skills";
import type { ContributedAction } from "../model/surfaces";
import { vendorNames } from "../model/vendors";
import { pluginCall, pluginReply } from "../verbs/call";
import PaletteMark from "./PaletteMark.svelte";

interface Props {
  sessions: Session[];
  badgeOf: (session: Session) => SessionBadge;
  now: number;
  projects: ProjectMark[];
  current: Session | null;
  accounts: AccountLimits[];
  contributed: ContributedAction[];
  layouts: string[];
  gatewayChecks: readonly GatewayCheck[];
  brandMark: (kind: string) => string | null;
  settings: SettingsGroup[];
  view: string;
  offered: readonly ScreenActionId[];
  platform: string;
  shortcuts: Record<string, string>;
  onchoose: (choice: PaletteChoice) => void;
  onclose: () => void;
}

let {
  sessions,
  badgeOf,
  now,
  projects,
  current,
  accounts,
  contributed,
  layouts,
  gatewayChecks,
  brandMark,
  settings,
  view,
  offered,
  platform,
  shortcuts,
  onchoose,
  onclose,
}: Props = $props();

const { language, t, label } = useLocale();
const listboxId = "palette-options";
const groupLabels = {
  current: "palette.group.current",
  accounts: "palette.group.accounts",
  actions: "palette.group.actions",
  sessions: "palette.group.sessions",
  settings: "palette.group.settings",
  commands: "palette.group.commands",
  plugins: "palette.group.plugins",
  skills: "palette.group.skills",
  issues: "palette.group.issues",
} as const satisfies Record<PaletteGroup, MessageKey>;

interface Notice {
  tone: "tx" | "err";
  text: string;
}

const vendorName = vendorNames();
const list = new ListboxState();
let typed = $state(fixtureOverlay()?.palette?.query ?? "");
let actionsOnly = $state(false);
let verbs = $state<DaemonVerb[] | null>(null);
let loadFailure = $state<Failure | null>(null);
let notice = $state<Notice | null>(null);
let gatewaySettings = $state.raw<ReadonlyMap<string, readonly string[]>>(new Map());

const query = $derived(paletteQueryOf(typed, actionsOnly));
const project = $derived(current?.project ?? "");
const skills = daemonResource(() => loadSkills(language).then(readingOfListing), {
  online: () => query.scope === "skills",
});
const issues = daemonResource(() => loadIssues(language, project).then(readingOfListing), {
  online: () => query.scope === "issues" && project !== "",
  key: () => project,
});
const scoped = $derived(
  query.scope === "skills" ? skills : query.scope === "issues" && project !== "" ? issues : null,
);
const failure = $derived(scoped === null ? loadFailure : scoped.failure);
const isLoading = $derived(scoped === null ? verbs === null : scoped.value === null);

const entries = $derived(
  buildPaletteEntries({
    sessions,
    badgeOf,
    now,
    projects,
    current,
    accounts,
    verbs: verbs ?? [],
    contributed,
    layouts,
    settings,
    gatewayChecks,
    gatewaySettings,
    skills: offeredSkills(skills.value ?? []),
    issues: issues.value ?? [],
    view,
    offered,
    shortcuts: builtinShortcutTargets(platform, shortcuts),
    translate: t,
    label,
    vendorName,
  }),
);
const visible = $derived(filterPaletteEntries(entries, query));
function optionId(index: number): string {
  return `palette-option-${index}`;
}

function failureText(failure: Failure): string {
  return failureLead(failure, t);
}

function replyNotice(reply: CommandReply, translate: Translate): Notice {
  if (reply.kind === "refused") {
    return {
      tone: "err",
      text: translate("palette.refused", { reason: detailOrNoDetail(reply.reason, translate) }),
    };
  }
  const lines = [reply.text, reply.notice, reply.output].filter(
    (line): line is string => line !== null && line !== "",
  );
  return { tone: "tx", text: lines.join("\n") };
}

async function runVerb(verb: DaemonVerb) {
  notice = { tone: "tx", text: t("palette.running", { command: verbKey(verb) }) };
  const outcome = await pluginReply(pluginCall(verb.path, {}, false), language);
  notice = outcome.ok
    ? replyNotice(outcome.reply, t)
    : { tone: "err", text: failureText(outcome.failure) };
}

async function copyCommand(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    notice = { tone: "tx", text: t("follow.copied") };
  } catch {
    notice = { tone: "err", text: t("follow.copyFailed") };
  }
}

async function choose(entry: PaletteEntry) {
  const command = entry.command;
  if (command.kind === "run") {
    await runVerb(command.verb);
    return;
  }
  if (command.kind === "usage") {
    notice = { tone: "tx", text: t("palette.usage", { usage: verbUsage(command.verb) }) };
    return;
  }
  if (command.kind === "copy") {
    await copyCommand(command.text);
    return;
  }
  onchoose(command);
}

function onkeydown(event: KeyboardEvent) {
  if (event.key === "Tab" && !event.shiftKey) {
    event.preventDefault();
    event.stopPropagation();
    actionsOnly = !actionsOnly;
    list.rest("first");
    return;
  }
  list.keydown(event);
}

async function readGatewaySettings(names: readonly string[]) {
  const labels = await Promise.all(names.map((name) => loadSettingLabels(language, name)));
  gatewaySettings = new Map(names.map((name, index) => [name, labels[index] ?? []]));
}

$effect(() => {
  const names = gatewayChecks.map(({ name }) => name);
  untrack(() => void readGatewaySettings(names));
});

function trailingKeys(index: number): string[] {
  return list.activeId === optionId(index) ? [t("keys.enter")] : [];
}

onMount(() => {
  let mounted = true;
  void loadDaemonVerbs(language).then((listing) => {
    if (!mounted) {
      return;
    }
    if (listing.ok) {
      verbs = listing.items;
    } else {
      loadFailure = listing.failure;
    }
  });
  return () => {
    mounted = false;
  };
});
</script>

{#snippet contextChip()}
  {#if current !== null}
    <Chip>
      <Badge text={projectMonogram(projectMarkOf(current.project, projects))} size={14} fontSize="var(--fs-8)" />
      {shortTitleOf(current)}
    </Chip>
  {/if}
{/snippet}

<Palette label={t("palette.label")} {onclose}>
  {#snippet search()}
    <PaletteSearch
      bind:value={typed}
      label={t("palette.search")}
      placeholder={t("palette.search")}
      controls={listboxId}
      expanded={visible.length > 0}
      activeId={list.activeId}
      oninput={() => list.rest("first")}
      context={current !== null ? contextChip : undefined}
      {onkeydown}
    />
  {/snippet}

  {#if visible.length === 0}
    <Text size="xs" tone="di">{t("palette.empty")}</Text>
  {:else}
    <Listbox id={listboxId} label={t("palette.label")} {list} maxHeight={400}>
      {#each visible as entry, index (entry.key)}
        {#if index === 0 || visible[index - 1]?.group !== entry.group}
          <ListboxHeading dense>{t(groupLabels[entry.group])}</ListboxHeading>
        {/if}
        {#snippet leading()}
          {#if entry.mark !== null}
            <PaletteMark mark={entry.mark} {brandMark} />
          {/if}
        {/snippet}
        <PaletteOption
          id={optionId(index)}
          {index}
          label={entry.label}
          detail={entry.detail}
          {leading}
          statusLabel={entry.statusLabel}
          statusTone={entry.statusTone}
          note={entry.note}
          keys={[...shortcutKeysOf(entry.shortcut ?? null, t), ...trailingKeys(index)]}
          onchoose={() => void choose(entry)}
        />
      {/each}
    </Listbox>
  {/if}

  {#if notice !== null}
    <PaletteNotice text={notice.text} tone={notice.tone} />
  {:else if failure !== null}
    <PaletteNotice text={failureText(failure)} tone="err" />
  {:else if isLoading}
    <PaletteNotice text={t("palette.loading")} />
  {/if}

  {#snippet footer()}
    <PaletteHint keys={["↑", "↓"]} label={t("palette.navigate")} />
    <PaletteHint keys={[t("keys.enter")]} label={t("palette.choose")} />
    <PaletteHint keys={[t("keys.tab")]} label={t(actionsOnly ? "palette.scope.all" : "palette.scope.actions")} />
    <Spacer />
    <PaletteHint prefix=">" label={t("palette.scope.commands")} />
    <PaletteHint prefix="/" label={t("palette.scope.skills")} />
    <PaletteHint prefix="#" label={t("palette.scope.issues")} />
  {/snippet}
</Palette>
