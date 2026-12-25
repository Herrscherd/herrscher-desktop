<script lang="ts">
import { onMount } from "svelte";
import type { CommandReply, Failure } from "../daemon";
import type { MessageKey, Translate } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  Badge,
  Chip,
  type IconGlyph,
  Listbox,
  ListboxHeading,
  ListboxState,
  Palette,
  PaletteHint,
  PaletteNotice,
  PaletteOption,
  PaletteSearch,
  SquareTerminal,
  Text,
} from "../lib/ui";
import type { ScreenActionId } from "../model/actions";
import { builtinShortcutTargets, shortcutKeysOf } from "../model/commandShortcuts";
import { type DaemonVerb, loadDaemonVerbs, verbKey, verbUsage } from "../model/commands";
import { detailOrNoDetail, failureLead } from "../model/failure";
import type { SessionBadge } from "../model/groups";
import {
  buildPaletteEntries,
  filterPaletteEntries,
  type PaletteChoice,
  type PaletteEntry,
  type PaletteGroup,
  type PaletteIcon,
} from "../model/palette";
import { type ProjectMark, projectMarkOf, projectMonogram } from "../model/projects";
import type { AccountLimits } from "../model/providers";
import type { SettingsGroup } from "../model/registry";
import { type Session, titleOf } from "../model/sessions";
import type { ContributedAction } from "../model/surfaces";
import { vendorNames } from "../model/vendors";
import { pluginCall, pluginReply } from "../verbs/call";

interface Props {
  sessions: Session[];
  badgeOf: (session: Session) => SessionBadge;
  now: number;
  projects: ProjectMark[];
  current: Session | null;
  accounts: AccountLimits[];
  contributed: ContributedAction[];
  layouts: string[];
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
} as const satisfies Record<PaletteGroup, MessageKey>;

const paletteIcons = {
  terminal: SquareTerminal,
} as const satisfies Record<PaletteIcon, IconGlyph>;

interface Notice {
  tone: "tx" | "err";
  text: string;
}

const vendorName = vendorNames();
const list = new ListboxState();
let query = $state("");
let verbs = $state<DaemonVerb[] | null>(null);
let loadFailure = $state<Failure | null>(null);
let notice = $state<Notice | null>(null);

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
    <Chip size="xs">
      <Badge text={projectMonogram(projectMarkOf(current.project, projects))} size={14} />
      {titleOf(current)}
    </Chip>
  {/if}
{/snippet}

<Palette label={t("palette.label")} {onclose}>
  {#snippet search()}
    <PaletteSearch
      bind:value={query}
      label={t("palette.search")}
      placeholder={t("palette.search")}
      controls={listboxId}
      expanded={visible.length > 0}
      activeId={list.activeId}
      oninput={() => list.rest("first")}
      context={current !== null ? contextChip : undefined}
      onkeydown={(event) => list.keydown(event)}
    />
  {/snippet}

  {#if visible.length === 0}
    <Text size="xs" tone="di">{t("palette.empty")}</Text>
  {:else}
    <Listbox id={listboxId} label={t("palette.label")} {list}>
      {#each visible as entry, index (entry.key)}
        {#if index === 0 || visible[index - 1]?.group !== entry.group}
          <ListboxHeading dense>{t(groupLabels[entry.group])}</ListboxHeading>
        {/if}
        <PaletteOption
          id={optionId(index)}
          {index}
          label={entry.label}
          detail={entry.detail}
          badge={entry.badge}
          icon={entry.icon === undefined ? null : paletteIcons[entry.icon]}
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
  {:else if loadFailure !== null}
    <PaletteNotice text={failureText(loadFailure)} tone="err" />
  {:else if verbs === null}
    <PaletteNotice text={t("palette.loading")} />
  {/if}

  {#snippet footer()}
    <PaletteHint keys={["↑", "↓"]} label={t("palette.navigate")} />
    <PaletteHint keys={[t("keys.enter")]} label={t("palette.choose")} />
    <PaletteHint keys={[t("keys.escape")]} label={t("palette.dismiss")} />
  {/snippet}
</Palette>
