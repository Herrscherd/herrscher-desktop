<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Chip, ComboInput, Listbox, ListboxOption, LiveStatus, Stack, Text } from "../lib/ui";
import type { BranchPickerStatus } from "../model/branchChoices";
import { branchOnEnter, keepHighlight, rankBranches } from "../model/branchSuggestions";
import { listboxKeyAction, stepActive } from "../model/listbox";
import { type BranchList, type BranchOption, branchOptions } from "../model/worktrees";

interface Props {
  value?: string;
  label: string;
  branches: BranchList | null;
  status: BranchPickerStatus;
}

let { value = $bindable(""), label, branches, status }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
let active = $state(-1);
let open = $state(false);
let shownNames: readonly string[] = [];

const options = $derived(branches === null ? [] : branchOptions(branches));
const suggestions = $derived(rankBranches(options, value));
const suggestionNames = $derived(suggestions.map((option) => option.name));
const isExpanded = $derived(open && suggestions.length > 0);
const activeId = $derived(
  active >= 0 && active < suggestions.length ? optionId(active) : undefined,
);
const statusMessage = $derived(
  status === "loading"
    ? t("newSession.branchLoading")
    : status === "failed"
      ? t("newSession.branchUnavailable")
      : "",
);

$effect(() => {
  value;
  active = -1;
});

$effect(() => {
  const names = suggestionNames;
  untrack(() => {
    active = keepHighlight(shownNames, names, active);
    shownNames = names;
  });
});

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function choose(option: BranchOption) {
  value = option.name;
  active = -1;
  open = false;
}

function onwindowpointerdown(event: PointerEvent) {
  if (!(event.target instanceof Element) || event.target.closest("[role=combobox], [role=listbox]") === null) {
    open = false;
  }
}

function onkeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && isExpanded) {
    event.preventDefault();
    open = false;
    return;
  }
  const action = listboxKeyAction(event.key);
  if (action === null) {
    return;
  }
  if (action === "choose") {
    if (active < 0) {
      return;
    }
    event.preventDefault();
    value = branchOnEnter(suggestions, value, active);
    active = -1;
    open = false;
    return;
  }
  event.preventDefault();
  open = true;
  active = stepActive(suggestions.length, active, action);
}
</script>

<svelte:window onpointerdown={onwindowpointerdown} />

<Stack direction="column" gap={2} grow>
  <Stack direction="column">
    <ComboInput
      bind:value
      {label}
      placeholder={t("newSession.basePlaceholder")}
      expanded={isExpanded}
      onfocus={() => {
        open = true;
      }}
      controls={isExpanded ? listId : undefined}
      {activeId}
      {onkeydown}
    />
    <LiveStatus message={statusMessage} tone="di" fieldInset />
  </Stack>
  {#if isExpanded}
    <Listbox id={listId} label={t("newSession.branchSuggestions")}>
      {#each suggestions as option, index (option.name)}
        <ListboxOption
          id={optionId(index)}
          selected={option.name === value}
          active={index === active}
          onchoose={() => choose(option)}
          onhover={() => {
            active = index;
          }}
        >
          <Text tone="fg" size="md" mono truncate>{option.name}</Text>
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
  {/if}
</Stack>

