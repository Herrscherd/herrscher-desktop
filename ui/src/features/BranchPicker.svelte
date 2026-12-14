<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Chip,
  Icon,
  Listbox,
  ListboxHeading,
  ListboxOption,
  Picker,
  PickerSearch,
  Stack,
  Text,
} from "../lib/ui";
import { GitBranch } from "../lib/ui/icons";
import type { BranchPickerStatus } from "../model/branchChoices";
import { branchOnEnter, rankBranches, typedBranch } from "../model/branchSuggestions";
import { listboxKeyAction, moveActive } from "../model/listbox";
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
let open = $state(false);
let query = $state("");
let active = $state(-1);

const options = $derived(branches === null ? [] : branchOptions(branches));
const rows = $derived(rankBranches(options, query));
const shownBase = $derived(value !== "" ? value : (branches?.default ?? t("newSession.basePlaceholder")));
const activeId = $derived(active >= 0 && active < rows.length ? optionId(active) : undefined);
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
  active = -1;
}

function choose(option: BranchOption, close: (restoreFocus: boolean) => void) {
  query = "";
  value = option.name;
  close(true);
}

function onkey(event: KeyboardEvent, close: (restoreFocus: boolean) => void) {
  const action = listboxKeyAction(event.key);
  if (action === null || ((action === "first" || action === "last") && event.target instanceof HTMLInputElement)) {
    return;
  }
  event.preventDefault();
  if (action !== "choose") {
    active = moveActive(rows.length, active, action);
    return;
  }
  const typed = query.trim();
  query = "";
  value = branchOnEnter(rows, typed, active);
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
  {onkey}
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
        {activeId}
        oninput={() => {
          active = -1;
        }}
      />
      {#if statusMessage !== ""}
        <Text tone="di" size="xs">{statusMessage}</Text>
      {/if}
      <Listbox id={listId} label={t("newSession.branchSuggestions")}>
        <ListboxHeading>{t("newSession.branchLocal")}</ListboxHeading>
        {#each rows as option, index (option.name)}
          <ListboxOption
            id={optionId(index)}
            selected={option.name === value}
            active={index === active}
            onchoose={() => choose(option, close)}
            onhover={() => {
              active = index;
            }}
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
