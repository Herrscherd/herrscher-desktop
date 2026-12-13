<script lang="ts">
import { onMount } from "svelte";
import { type CommandReply, type Failure, runCommand } from "../daemon";
import type { MessageKey, Translate } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  Listbox,
  ListboxHeading,
  Palette,
  PaletteHint,
  PaletteNotice,
  PaletteOption,
  PaletteSearch,
  Text,
} from "../lib/ui";
import { type DaemonVerb, loadDaemonVerbs, verbKey, verbUsage } from "../model/commands";
import { initialActive, stepActive } from "../model/listbox";
import {
  buildPaletteEntries,
  filterPaletteEntries,
  type PaletteChoice,
  type PaletteEntry,
  type PaletteGroup,
  paletteKeyAction,
} from "../model/palette";
import type { ContributedAction } from "../model/surfaces";

interface Props {
  sessions: string[];
  contributed: ContributedAction[];
  layouts: string[];
  platform: string;
  onchoose: (choice: PaletteChoice) => void;
  onclose: () => void;
}

let { sessions, contributed, layouts, platform, onchoose, onclose }: Props = $props();

const { language, t } = useLocale();
const listboxId = "palette-options";
const groupLabels = {
  actions: "palette.group.actions",
  sessions: "palette.group.sessions",
  commands: "palette.group.commands",
  plugins: "palette.group.plugins",
} as const satisfies Record<PaletteGroup, MessageKey>;

interface Notice {
  tone: "tx" | "err";
  text: string;
}

let query = $state("");
let active = $state(0);
let verbs = $state<DaemonVerb[] | null>(null);
let loadFailure = $state<Failure | null>(null);
let notice = $state<Notice | null>(null);

const entries = $derived(
  buildPaletteEntries({ sessions, verbs: verbs ?? [], contributed, layouts, platform, translate: t }),
);
const visible = $derived(filterPaletteEntries(entries, query));
const activeIndex = $derived(initialActive(visible.length, active));
const activeId = $derived(activeIndex === -1 ? undefined : optionId(activeIndex));

function optionId(index: number): string {
  return `palette-option-${index}`;
}

function failureText(failure: Failure): string {
  return t(`failure.${failure.code}`);
}

function replyNotice(reply: CommandReply, translate: Translate): Notice {
  if (reply.kind === "refused") {
    return { tone: "err", text: translate("palette.refused", { reason: reply.reason }) };
  }
  const lines = [reply.text, reply.notice, reply.output].filter(
    (line): line is string => line !== null && line !== "",
  );
  return { tone: "tx", text: lines.join("\n") };
}

async function runVerb(verb: DaemonVerb) {
  notice = { tone: "tx", text: t("palette.running", { command: verbKey(verb) }) };
  const outcome = await runCommand(verb.path, language);
  notice = outcome.ok
    ? replyNotice(outcome.reply, t)
    : { tone: "err", text: failureText(outcome.failure) };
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
  onchoose(command);
}

function onkeydown(event: KeyboardEvent) {
  const action = paletteKeyAction(event);
  if (action === null) {
    return;
  }
  event.preventDefault();
  if (action === "choose") {
    const entry = visible[activeIndex];
    if (entry !== undefined) {
      void choose(entry);
    }
    return;
  }
  active = stepActive(visible.length, activeIndex, action);
}

onMount(() => {
  let current = true;
  void loadDaemonVerbs(language).then((listing) => {
    if (!current) {
      return;
    }
    if (listing.ok) {
      verbs = listing.items;
    } else {
      loadFailure = listing.failure;
    }
  });
  return () => {
    current = false;
  };
});
</script>

<Palette label={t("palette.label")} {onclose}>
  {#snippet search()}
    <PaletteSearch
      bind:value={query}
      label={t("palette.search")}
      placeholder={t("palette.search")}
      controls={listboxId}
      expanded={visible.length > 0}
      {activeId}
      oninput={() => {
        active = 0;
      }}
      {onkeydown}
    />
  {/snippet}

  {#if visible.length === 0}
    <Text size="xs" tone="di">{t("palette.empty")}</Text>
  {:else}
    <Listbox id={listboxId} label={t("palette.label")} {activeId}>
      {#each visible as entry, index (entry.key)}
        {#if index === 0 || visible[index - 1]?.group !== entry.group}
          <ListboxHeading>{t(groupLabels[entry.group])}</ListboxHeading>
        {/if}
        <PaletteOption
          id={optionId(index)}
          active={index === activeIndex}
          label={entry.label}
          detail={entry.detail}
          keys={entry.shortcut?.split("+") ?? []}
          onchoose={() => void choose(entry)}
          onhover={() => {
            active = index;
          }}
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
