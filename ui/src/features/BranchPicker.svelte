<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Button,
  Icon,
  Kbd,
  Listbox,
  ListboxHeading,
  ListboxOption,
  ListboxState,
  Picker,
  PickerSearch,
  RowWithAction,
  Stack,
  Text,
} from "../lib/ui";
import { GitBranch } from "../lib/ui/icons";
import type { BranchPickerStatus } from "../model/branchChoices";
import { rankBranches, resolveTypedBranch } from "../model/branchSuggestions";
import {
  type BranchList,
  type BranchOption,
  branchOptions,
  type LocalBranch,
  worktreeDeleteBranchArgv,
} from "../model/worktrees";

interface Props {
  value?: string;
  branches: BranchList | null;
  status: BranchPickerStatus;
  ondelete: (argv: string[]) => void;
  startOpen?: boolean;
}

let { value = $bindable(""), branches, status, ondelete, startOpen = false }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
const createId = `${uid}-create`;
let open = $state(untrack(() => startOpen));
const list = new ListboxState();
let query = $state("");

const options = $derived(branches === null ? [] : branchOptions(branches));
const rows = $derived(
  rankBranches(options, query).map((option) => ({
    option,
    local: branches?.local.find((branch) => branch.name === option.name) ?? null,
  })),
);
const typed = $derived(query.trim());
const creatable = $derived(typed !== "" && !options.some((option) => option.name === typed));
const shownBase = $derived(
  value !== "" ? value : (branches?.default ?? t("newSession.basePlaceholder")),
);
const statusMessage = $derived(
  status === "loading"
    ? t("newSession.branchLoading")
    : status === "failed"
      ? t("newSession.branchUnavailable")
      : "",
);

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function onopen() {
  query = "";
  list.rest("first");
}

function choose(name: string, close: () => void) {
  query = "";
  value = name;
  close();
}

function commitTyped(close: () => void) {
  const resolved = resolveTypedBranch(query, options);
  if (resolved !== null) {
    choose(resolved, close);
  }
}

function onkeydown(event: KeyboardEvent, close: () => void) {
  if (event.key === "Escape") {
    close();
    return;
  }
  list.keydown(event, () => commitTyped(close));
}

function deletable(local: LocalBranch | null): local is LocalBranch {
  return branches !== null && local !== null && worktreeDeleteBranchArgv(branches, local) !== null;
}

function remove(branch: LocalBranch) {
  const argv = branches === null ? null : worktreeDeleteBranchArgv(branches, branch);
  if (argv !== null) {
    ondelete(argv);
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
</script>

<Picker
  chevronSize={12}
  label={t("newSession.base")}
  triggerLabel={shownBase}
  bind:open
  width={460}
  chevron={false}
  align="start"
  flush
  {onopen}
>
  {#snippet content()}
    <Icon glyph={GitBranch} size={12} tone="di" />
    <Text tone="fg" size="xs" mono truncate>{shownBase}</Text>
    <Text tone="di" size="xs">{t("newSession.newWorktree")}</Text>
  {/snippet}
  {#snippet panel({ close })}
    <Stack direction="column" fid="branch-picker">
      <PickerSearch
        bind:value={query}
        label={t("newSession.base")}
        placeholder={t("newSession.basePlaceholder")}
        controls={listId}
        activeId={list.activeId}
        oninput={() => list.rest("first")}
        onkeydown={(event) => onkeydown(event, close)}
      />
      <Listbox id={listId} label={t("newSession.branchSuggestions")} {list}>
        {#if statusMessage !== ""}
          <Text tone="di" size="xs">{statusMessage}</Text>
        {/if}
        {#if creatable}
          <ListboxOption
            id={createId}
            index={rows.length}
            selected={false}
            onchoose={() => choose(typed, close)}
          >
            <Icon glyph={GitBranch} size={14} tone="info" />
            <Stack direction="column">
              <Text tone="fg" size="md" truncate dense>
                {t("newSession.branchCreateFrom", {
                  name: typed,
                  base: branches?.default ?? t("newSession.basePlaceholder"),
                })}
              </Text>
              <Text size="caption" tone="di" truncate dense>{t("newSession.branchCreateHint")}</Text>
            </Stack>
          </ListboxOption>
        {/if}
        {#if rows.length > 0}
          <ListboxHeading>{t("newSession.branchLocal")}</ListboxHeading>
        {/if}
        {#each rows as { option, local }, index (option.name)}
          <RowWithAction>
            {#snippet main()}
              <ListboxOption
                id={optionId(index)}
                {index}
                selected={option.name === value}
                onchoose={() => choose(option.name, close)}
              >
                <Icon glyph={GitBranch} size={14} tone={option.checkedOut ? "info" : "mu"} />
                <Stack direction="column">
                  <Text tone="fg" size="md" mono truncate dense>{option.name}</Text>
                  {#if stateNote(option, local) !== ""}
                    <Text size="caption" tone="di" truncate dense>{stateNote(option, local)}</Text>
                  {/if}
                </Stack>
                {#if local !== null && local.ahead !== null && local.ahead > 0}
                  <Text size="caption" tone="di" numeric>↑{local.ahead}</Text>
                {/if}
                {#if local !== null && local.behind !== null && local.behind > 0}
                  <Text size="caption" tone="di" numeric>↓{local.behind}</Text>
                {/if}
              </ListboxOption>
            {/snippet}
            {#snippet action()}
              {#if deletable(local)}
                <Button
                  variant="ghost"
                  size="sm"
                  label={t("newSession.branchDelete")}
                  onclick={() => remove(local)}
                >
                  {t("newSession.branchDelete")}
                </Button>
              {/if}
            {/snippet}
          </RowWithAction>
        {/each}
      </Listbox>
      <Stack direction="row" align="center" gap={2}>
        <Kbd>↵</Kbd>
        <Text size="caption" tone="di">{t("newSession.branchFootChoose")}</Text>
        <Kbd>↑↓</Kbd>
        <Text size="caption" tone="di">{t("newSession.branchFootNavigate")}</Text>
        <Kbd>Esc</Kbd>
        <Text size="caption" tone="di">{t("newSession.branchFootClose")}</Text>
      </Stack>
    </Stack>
  {/snippet}
</Picker>
