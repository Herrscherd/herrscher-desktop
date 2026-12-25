<script lang="ts">
import { onMount } from "svelte";
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  Button,
  Icon,
  Listbox,
  ListboxHeading,
  ListboxOption,
  ListboxState,
  PaletteHint,
  Picker,
  PickerSearch,
  RowWithAction,
  Stack,
  Text,
} from "../lib/ui";
import { GitBranch } from "../lib/ui/icons";
import { type BranchPickerStatus, branchListMessage } from "../model/branchChoices";
import {
  type BranchGroupKind,
  branchGroups,
  knownBranches,
  resolveTypedBranch,
} from "../model/branchSuggestions";
import { fixtureOverlay } from "../model/fixtureOverlay";
import { elapsedSince, elapsedText } from "../model/time";
import {
  type BranchList,
  type BranchOption,
  type LocalBranch,
  worktreeDeleteBranchCall,
} from "../model/worktrees";
import type { VerbCall } from "../verbs/call";

interface Props {
  value?: string;
  branches: BranchList | null;
  status: BranchPickerStatus;
  shared: boolean;
  now: number;
  ondelete: (call: VerbCall) => void;
  onreopen: () => void;
}

let { value = $bindable(""), branches, status, shared, now, ondelete, onreopen }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
const openedByFixture = fixtureOverlay()?.branch ?? false;
const groupHeadings: Record<BranchGroupKind, MessageKey> = {
  default: "newSession.basePlaceholder",
  worktree: "worktrees.list",
  local: "newSession.branchLocal",
};
const list = new ListboxState();
let open = $state(false);
let query = $state("");

onMount(() => {
  open = openedByFixture;
});

const options = $derived(branches === null ? [] : knownBranches(branches));
const groups = $derived(branches === null ? [] : branchGroups(branches, query));
const knownBase = $derived(value !== "" ? value : (branches?.default ?? ""));
const shownBase = $derived(knownBase === "" ? t("newSession.basePlaceholder") : knownBase);
const message = $derived(branchListMessage(status, query, groups.length));

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function onopen() {
  query = "";
  list.rest("first");
  onreopen();
}

function choose(name: string, close: () => void) {
  query = "";
  value = name;
  close();
}

function commitTyped(close: () => void) {
  const resolved = resolveTypedBranch(query, options);
  query = "";
  if (resolved !== null) {
    value = resolved;
  }
  close();
}

function onkeydown(event: KeyboardEvent, close: () => void) {
  if (event.key === "Escape") {
    close();
    return;
  }
  list.keydown(event, () => commitTyped(close));
}

function deletable(local: LocalBranch | null): local is LocalBranch {
  return branches !== null && local !== null && worktreeDeleteBranchCall(branches, local) !== null;
}

function remove(branch: LocalBranch) {
  const call = branches === null ? null : worktreeDeleteBranchCall(branches, branch);
  if (call !== null) {
    ondelete(call);
  }
}

function stateNote(option: BranchOption, local: LocalBranch | null): string {
  if (option.current) {
    return t("newSession.branchCurrent");
  }
  if (option.checkedOut) {
    return t("newSession.branchCheckedOutNote");
  }
  if (local?.merged === true) {
    return t("newSession.branchMerged");
  }
  return "";
}

function ageText(local: LocalBranch | null): string {
  if (local === null || local.merged === true || local.lastCommit <= 0) {
    return "";
  }
  const elapsed = elapsedSince(local.lastCommit * 1000, now);
  return elapsed.unit === "yesterday"
    ? elapsedText(elapsed, t)
    : t("newSession.branchAge", { elapsed: elapsedText(elapsed, t) });
}

function detailText(option: BranchOption, local: LocalBranch | null): string {
  return [stateNote(option, local), ageText(local)].filter((part) => part !== "").join(", ");
}
</script>

<Picker
  chevronSize={12}
  label={t("newSession.base")}
  triggerLabel={shownBase}
  fid="branch-popover"
  footFid="branch-foot"
  bind:open
  width={460}
  chevron={false}
  align="start"
  {onopen}
>
  {#snippet content()}
    <Icon glyph={GitBranch} size={12} tone="di" />
    <Text tone="fg" size="xs" mono={knownBase !== ""} truncate>{shownBase}</Text>
    <Text tone="di" size="xs">
      {t(shared ? "newSession.isolation.shared" : "newSession.newWorktree")}
    </Text>
  {/snippet}
  {#snippet header({ close })}
    <PickerSearch
      heading
      bind:value={query}
      label={t("newSession.base")}
      placeholder={t("newSession.branchSearch")}
      controls={listId}
      activeId={list.activeId}
      oninput={() => list.rest("first")}
      onkeydown={(event) => onkeydown(event, close)}
    />
  {/snippet}
  {#snippet panel({ close })}
    {#if message !== null}
      <Text
        as="p"
        fid="branch-message"
        role="status"
        tone="mu"
        size="xs"
        wrap="anywhere"
        paddingCss="var(--space-8)"
      >
        {t(message, { name: query.trim() })}
      </Text>
    {/if}
    <Listbox id={listId} label={t("newSession.branchSuggestions")} {list}>
      {#each groups as group (group.kind)}
        <ListboxHeading dense>{t(groupHeadings[group.kind])}</ListboxHeading>
        {#each group.rows as { index, option, local } (option.name)}
          <RowWithAction flush revealed={deletable(local)}>
            {#snippet main()}
              <ListboxOption
                id={optionId(index)}
                {index}
                selected={option.name === value}
                onchoose={() => choose(option.name, close)}
              >
                <Icon glyph={GitBranch} size={14} tone={option.checkedOut ? "info" : "mu"} />
                <Stack direction="column" grow fid={`branch-${option.name}`}>
                  <Text tone="fg" size="md" mono truncate dense>{option.name}</Text>
                  {#if detailText(option, local) !== ""}
                    <Text size="caption" tone="di" truncate dense>{detailText(option, local)}</Text>
                  {/if}
                </Stack>
                {#if local !== null && local.ahead !== null && local.ahead > 0}
                  <Text size="caption" tone="di" numeric>↑{local.ahead}</Text>
                {/if}
                {#if local !== null && local.behind !== null && local.behind > 0}
                  <Text size="caption" tone="warn" numeric>↓{local.behind}</Text>
                {/if}
              </ListboxOption>
            {/snippet}
            {#snippet action()}
              {#if deletable(local)}
                <Button
                  variant="ghost"
                  size="sm"
                  label={t("newSession.branchDeleteNamed", { name: local.name })}
                  onclick={() => remove(local)}
                >
                  {t("newSession.branchDelete")}
                </Button>
              {/if}
            {/snippet}
          </RowWithAction>
        {/each}
      {/each}
    </Listbox>
  {/snippet}
  {#snippet footer()}
    <PaletteHint
      fid="branch-foot-choose"
      keys={[t("keys.enter")]}
      label={t("newSession.branchFootChoose")}
    />
    <PaletteHint keys={["↑", "↓"]} label={t("newSession.branchFootNavigate")} />
    <PaletteHint
      fid="branch-foot-close"
      keys={[t("keys.escape")]}
      label={t("newSession.branchFootClose")}
    />
  {/snippet}
</Picker>
