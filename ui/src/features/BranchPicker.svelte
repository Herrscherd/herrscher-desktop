<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Chip,
  Icon,
  Listbox,
  ListboxHeading,
  ListboxOption,
  ListboxState,
  Picker,
  PickerSearch,
  Stack,
  Text,
} from "../lib/ui";
import { GitBranch } from "../lib/ui/icons";
import type { BranchPickerStatus } from "../model/branchChoices";
import { rankBranches, typedBranch } from "../model/branchSuggestions";
import { type BranchList, type BranchOption, branchOptions } from "../model/worktrees";

interface Props {
  value?: string;
  branches: BranchList | null;
  status: BranchPickerStatus;
}

let { value = $bindable(""), branches, status }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
const list = new ListboxState();
let open = $state(false);
let query = $state("");

const options = $derived(branches === null ? [] : branchOptions(branches));
const rows = $derived(rankBranches(options, query));
const shownBase = $derived(value !== "" ? value : (branches?.default ?? t("newSession.basePlaceholder")));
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

let wasOpen = false;

$effect(() => {
  if (wasOpen && !open) {
    const typed = typedBranch(untrack(() => query));
    if (typed !== null) {
      value = typed;
    }
    query = "";
  }
  wasOpen = open;
});

function onopen() {
  query = "";
  list.rest("none");
}

function choose(option: BranchOption, close: (restoreFocus: boolean) => void) {
  query = "";
  value = option.name;
  close(true);
}

function commitTyped(close: (restoreFocus: boolean) => void) {
  const typed = query.trim();
  query = "";
  value = typed;
  close(true);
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
  {onopen}
>
  {#snippet content()}
    <Icon glyph={GitBranch} size={12} tone="di" />
    <Text tone="fg" size="xs" mono truncate>{shownBase}</Text>
    <Text tone="di" size="xs">{t("newSession.newWorktree")}</Text>
  {/snippet}
  {#snippet panel({ close })}
    <Stack direction="column" gap={2}>
      <PickerSearch
        bind:value={query}
        label={t("newSession.base")}
        placeholder={t("newSession.basePlaceholder")}
        controls={listId}
        activeId={list.activeId}
        oninput={() => list.rest("none")}
        onkeydown={(event) => list.keydown(event, () => commitTyped(close))}
      />
      {#if statusMessage !== ""}
        <Text tone="di" size="xs">{statusMessage}</Text>
      {/if}
      <Listbox id={listId} label={t("newSession.branchSuggestions")} {list}>
        <ListboxHeading>{t("newSession.branchLocal")}</ListboxHeading>
        {#each rows as option, index (option.name)}
          <ListboxOption
            id={optionId(index)}
            {index}
            selected={option.name === value}
            onchoose={() => choose(option, close)}
          >
            <Text tone="fg" size="sm" mono truncate>{option.name}</Text>
            {#if option.current}
              <Chip tone="info" size="xs">{t("newSession.branchCurrent")}</Chip>
            {/if}
            {#if option.isDefault}
              <Chip tone="neutral" size="xs">{t("newSession.branchDefaultTag")}</Chip>
            {/if}
            {#if option.checkedOut}
              <Chip tone="warn" size="xs">{t("newSession.branchCheckedOut")}</Chip>
            {/if}
          </ListboxOption>
        {/each}
      </Listbox>
    </Stack>
  {/snippet}
</Picker>
