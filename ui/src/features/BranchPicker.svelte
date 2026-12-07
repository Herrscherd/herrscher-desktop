<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, Listbox, ListboxOption, Picker, PickerSearch, Text } from "../lib/ui";
import type { BranchPickerStatus } from "../model/branchChoices";
import { initialActive, listboxKeyAction, stepActive } from "../model/listbox";
import {
  type BranchList,
  type BranchOption,
  branchOptions,
  filterBranches,
  freeBranch,
} from "../model/worktrees";

interface Props {
  value?: string;
  branches: BranchList | null;
  status: BranchPickerStatus;
}

let { value = $bindable(""), branches, status }: Props = $props();

interface Row {
  key: string;
  label: string;
  option: BranchOption | null;
}

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);
let query = $state("");
let active = $state(-1);

const options = $derived(branches === null ? [] : branchOptions(branches));
const rows = $derived<Row[]>(buildRows(options, query, t("newSession.basePlaceholder")));
const selectedIndex = $derived(rows.findIndex((row) => row.key === value));
const activeId = $derived(active >= 0 && active < rows.length ? optionId(active) : undefined);
const triggerLabel = $derived(value === "" ? t("newSession.basePlaceholder") : value);
const statusMessage = $derived(
  status === "loading"
    ? t("newSession.branchLoading")
    : status === "failed"
      ? t("newSession.branchUnavailable")
      : "",
);

function buildRows(all: BranchOption[], search: string, projectDefault: string): Row[] {
  const matching = filterBranches(all, search).map((option) => ({
    key: option.name,
    label: option.name,
    option,
  }));
  const typed = freeBranch(all, search);
  const defaultRow: Row[] =
    search.trim() === "" ? [{ key: "", label: projectDefault, option: null }] : [];
  const freeRow: Row[] =
    typed === null ? [] : [{ key: typed, label: t("newSession.branchUse", { name: typed }), option: null }];
  return [...defaultRow, ...matching, ...freeRow];
}

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function choose(row: Row, close: (restoreFocus: boolean) => void) {
  value = row.key;
  close(true);
}

function onkey(event: KeyboardEvent, close: (restoreFocus: boolean) => void) {
  const action = listboxKeyAction(event.key);
  if (action === null || (action === "choose" && event.target instanceof HTMLButtonElement)) {
    return;
  }
  event.preventDefault();
  if (action === "choose") {
    const row = rows[active];
    if (row !== undefined) {
      choose(row, close);
    }
    return;
  }
  active = stepActive(rows.length, active, action);
}
</script>

<Picker
  label={t("newSession.base")}
  triggerLabel={triggerLabel}
  bind:open
  width={460}
  align="start"
  onopen={() => {
    active = initialActive(rows.length, selectedIndex);
  }}
  onkey={onkey}
>
  {#snippet content()}
    {triggerLabel}
  {/snippet}
  {#snippet panel({ close })}
    <PickerSearch
      bind:value={query}
      label={t("newSession.branchSearch")}
      placeholder={t("newSession.branchSearch")}
      controls={listId}
      {activeId}
      oninput={() => {
        active = 0;
      }}
    />
    {#if statusMessage !== ""}
      <Text size="sm" tone="di">{statusMessage}</Text>
    {/if}
    <Listbox id={listId} label={t("newSession.base")} {activeId}>
      {#if rows.length === 0}
        <Text size="sm" tone="di">{t("newSession.branchNone")}</Text>
      {/if}
      {#each rows as row, index (row.key)}
        <ListboxOption
          id={optionId(index)}
          selected={row.key === value}
          active={index === active}
          onchoose={() => choose(row, close)}
          onhover={() => {
            active = index;
          }}
        >
          <Text tone="fg" size="md" mono={row.option !== null} truncate>{row.label}</Text>
          {#if row.option?.current}
            <Chip tone="info" size="xs">{t("newSession.branchCurrent")}</Chip>
          {/if}
          {#if row.option?.isDefault}
            <Chip tone="neutral" size="xs">{t("newSession.branchDefaultTag")}</Chip>
          {/if}
          {#if row.option?.checkedOut}
            <Chip tone="warn" size="xs">{t("newSession.branchCheckedOut")}</Chip>
          {/if}
        </ListboxOption>
      {/each}
    </Listbox>
  {/snippet}
</Picker>
