<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Icon, Picker, Text } from "../lib/ui";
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
let open = $state(untrack(() => startOpen));
let query = $state("");
let active = $state(0);

const options = $derived(branches === null ? [] : branchOptions(branches));
const rows = $derived(
  rankBranches(options, query).map((option) => ({
    option,
    local: branches?.local.find((branch) => branch.name === option.name) ?? null,
  })),
);
const typed = $derived(query.trim());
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
  active = 0;
}

function choose(name: string, close: () => void) {
  query = "";
  value = name;
  close();
}

function commitTyped(close: () => void) {
  const entry = rows[active];
  if (entry !== undefined) {
    choose(entry.option.name, close);
    return;
  }
  const resolved = resolveTypedBranch(query, options);
  if (resolved !== null) {
    choose(resolved, close);
  }
}

function onkeydown(event: KeyboardEvent, close: () => void) {
  const count = rows.length;
  if (event.key === "ArrowDown" && count > 0) {
    event.preventDefault();
    active = (active + 1) % count;
  } else if (event.key === "ArrowUp" && count > 0) {
    event.preventDefault();
    active = (active - 1 + count) % count;
  } else if (event.key === "Enter") {
    event.preventDefault();
    commitTyped(close);
  } else if (event.key === "Escape") {
    close();
  }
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
    <div class="pop-h" data-fid="branch-picker">
      <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#a3a3a3" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="glyph"><path d="m21 21-4.34-4.34" /><circle cx="11" cy="11" r="8" /></svg>
      <input
        class="search mono"
        data-autofocus
        type="text"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={rows.length > 0 ? optionId(active) : undefined}
        aria-label={t("newSession.base")}
        placeholder={t("newSession.basePlaceholder")}
        bind:value={query}
        oninput={() => (active = 0)}
        onkeydown={(event) => onkeydown(event, close)}
      />
    </div>
    <div class="body" id={listId} role="listbox" aria-label={t("newSession.branchSuggestions")}>
      {#if statusMessage !== ""}
        <div class="status"><Text tone="di" size="xs">{statusMessage}</Text></div>
      {/if}
      {#if typed !== "" && !options.some((option) => option.name === typed)}
        <button type="button" class="mi" onclick={() => choose(typed, close)}>
          <span class="glyph-box">
            <Icon glyph={GitBranch} size={14} tone="info" />
          </span>
          <span class="grow col">
            <span>{t("newSession.branchCreateFrom", { name: typed, base: branches?.default ?? t("newSession.basePlaceholder") })}</span>
            <span class="di xs">{t("newSession.branchCreateHint")}</span>
          </span>
        </button>
      {/if}
      {#if rows.length > 0}
        <div class="ml">{t("newSession.branchLocal")}</div>
      {/if}
      {#each rows as { option, local }, index (option.name)}
        <div
          id={optionId(index)}
          class="mi row"
          class:on={index === active}
          role="option"
          tabindex="-1"
          aria-selected={option.name === value}
          onpointermove={() => (active = index)}
          onclick={() => choose(option.name, close)}
          onkeydown={(event) => {
            if (event.key === "Enter") choose(option.name, close);
          }}
        >
          <span class="glyph-box">
            <Icon glyph={GitBranch} size={14} tone={option.checkedOut ? "info" : "mu"} />
          </span>
          <span class="grow col text">
            <span class="mono trunc name">{option.name}</span>
            {#if stateNote(option, local) !== ""}
              <span class="di trunc xs">{stateNote(option, local)}</span>
            {/if}
          </span>
          {#if local !== null && local.ahead !== null && local.ahead > 0}
            <span
              class="counts xs tnum di"
              title={t("newSession.branchAheadTitle", { count: local.ahead })}>↑{local.ahead}</span
            >
          {/if}
          {#if local !== null && local.behind !== null && local.behind > 0}
            <span
              class="counts xs tnum di"
              title={t("newSession.branchBehindTitle", { count: local.behind })}>↓{local.behind}</span
            >
          {/if}
          {#if deletable(local)}
            <button
              type="button"
              class="btn gh sm"
              onclick={(event) => {
                event.stopPropagation();
                remove(local);
              }}>{t("newSession.branchDelete")}</button
            >
          {/if}
        </div>
      {/each}
    </div>
    <div class="pop-foot">
      <span class="f g1"><span class="kbd">↵</span>{t("newSession.branchFootChoose")}</span>
      <span class="f g1"><span class="kbd">↑↓</span>{t("newSession.branchFootNavigate")}</span>
      <span class="grow"></span>
      <span class="f g1"><span class="kbd">Esc</span>{t("newSession.branchFootClose")}</span>
    </div>
  {/snippet}
</Picker>

<style>
  .pop-h {
    height: 44px;
    padding: 0 10px 0 14px;
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .glyph {
    flex-shrink: 0;
  }

  .search {
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    background: none;
    border: 0;
    outline: none;
    color: var(--fg);
    font-size: 12.5px;
  }

  .body {
    padding: 4px;
    max-height: 360px;
    overflow-y: auto;
  }

  .status {
    padding: 6px 8px;
  }

  .ml {
    padding: 6px 8px 3px;
    font-size: 11px;
    color: var(--di);
    font-weight: 500;
  }

  .mi {
    width: 100%;
    min-height: 34px;
    padding: 5px 8px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    color: var(--tx);
    background: none;
    border: 0;
    text-align: left;
    cursor: pointer;
  }

  .mi:hover,
  .mi.on {
    background: var(--active);
  }

  .glyph-box {
    display: inline-flex;
    flex-shrink: 0;
  }

  .text {
    line-height: 1.3;
  }

  .name {
    font-size: 12px;
    color: #e5e5e5;
  }

  .counts {
    display: inline-flex;
    align-items: center;
    gap: 1px;
  }

  .xs {
    font-size: 11px;
  }

  .tnum {
    font-variant-numeric: tabular-nums;
  }

  .pop-foot {
    min-height: 34px;
    padding: 6px 10px 6px 14px;
    border-top: 1px solid var(--line);
    background: rgba(255, 255, 255, 0.015);
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 11px;
    color: var(--di);
    flex-shrink: 0;
  }

  .kbd {
    height: 17px;
    min-width: 17px;
    padding: 0 4px;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.06);
    box-shadow: inset 0 -1px 0 rgba(255, 255, 255, 0.06);
    font: 500 10px "JetBrains Mono", monospace;
    color: var(--mu);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .f {
    display: flex;
    align-items: center;
  }

  .g1 {
    gap: 4px;
  }

  .grow {
    flex: 1 1 auto;
  }

  .col {
    display: flex;
    flex-direction: column;
  }

  .trunc {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .mono {
    font-family: "JetBrains Mono", ui-monospace, monospace;
  }

  .di {
    color: var(--di);
  }

  .btn.gh {
    height: 24px;
    padding: 0 8px;
    border-radius: 6px;
    font-size: 12px;
    color: var(--mu);
    background: none;
    border: 0;
    cursor: pointer;
    flex-shrink: 0;
  }

  .btn.gh:hover {
    background: var(--hover);
  }
</style>
