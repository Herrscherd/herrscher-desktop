<script lang="ts">
import { onMount } from "svelte";
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  Button,
  CircleDot,
  GitBranch,
  GitBranchPlus,
  Icon,
  Kbd,
  Listbox,
  ListboxHeading,
  ListboxOption,
  ListboxState,
  PaletteHint,
  Picker,
  PickerSearch,
  RowWithAction,
  Segmented,
  Spacer,
  Stack,
  Text,
  TrashGlyph,
} from "../lib/ui";
import { type BranchPickerStatus, branchListMessage } from "../model/branchChoices";
import {
  type BranchGroupKind,
  type BranchRow,
  type BranchSources,
  branchGroups,
  creatableBranch,
  createRowIndex,
  knownBranches,
  proposedIssue,
  resolveTypedBranch,
} from "../model/branchSuggestions";
import { fixtureOverlay } from "../model/fixtureOverlay";
import type { ForgeIssue } from "../model/forge";
import type { NewBranch } from "../model/newSession";
import { type LocalBranch, withoutRemote, worktreeDeleteBranchCall } from "../model/worktrees";
import type { VerbCall } from "../verbs/call";
import BranchRowBody from "./BranchRowBody.svelte";
import CodeRuns from "./CodeRuns.svelte";

interface Props {
  value?: string;
  branch?: NewBranch | null;
  shared?: boolean;
  sources: BranchSources | null;
  status: BranchPickerStatus;
  proposal: ForgeIssue | null;
  now: number;
  sessionTitle: (name: string) => string;
  ondelete: (call: VerbCall) => void;
  onreopen: () => void;
}

let {
  value = $bindable(""),
  branch = $bindable(null),
  shared = $bindable(false),
  sources,
  status,
  proposal,
  now,
  sessionTitle,
  ondelete,
  onreopen,
}: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
const overlay = fixtureOverlay();
const groupHeadings: Record<BranchGroupKind, MessageKey> = {
  default: "newSession.basePlaceholder",
  worktree: "worktrees.list",
  local: "newSession.branchLocal",
  pull: "newSession.branchPulls",
};
const baseFloor = "13ch";
const list = new ListboxState();
let open = $state(false);
let query = $state("");

onMount(() => {
  open = overlay?.branch ?? false;
  query = overlay?.form?.branchQuery ?? "";
});

const offered = $derived<BranchSources | null>(
  sources === null || !shared
    ? sources
    : { ...sources, list: { ...sources.list, acceptsBranchName: undefined } },
);
const defaultBase = $derived(sources?.list.default ?? "");
const defaultName = $derived(sources === null ? "" : withoutRemote(defaultBase, sources.list));
const knownBase = $derived(value !== "" ? value : defaultBase);
const awaitingBase = $derived(knownBase === "" && status === "loading");
const baseWord = $derived(
  t(awaitingBase ? "newSession.baseLoading" : "newSession.basePlaceholder"),
);
const shownBase = $derived(knownBase === "" ? baseWord : knownBase);
const named = $derived(shared || branch === null ? "" : branch.name);
const restingOnBase = $derived(named === "" && value === "" && status !== "idle");
const shownBranch = $derived(named === "" ? shownBase : named);
const groups = $derived(offered === null ? [] : branchGroups(offered, query));
const rows = $derived(groups.flatMap((group) => group.rows));
const created = $derived(offered === null ? null : creatableBranch(offered.list, query));
const proposed = $derived(offered === null ? null : proposedIssue(offered.list, proposal));
const message = $derived(
  branchListMessage(status, query, created === null ? rows.length : rows.length + 1),
);
const placeOptions = $derived([
  { value: "worktree", label: t("newSession.placeWorktree") },
  { value: "shared", label: t("newSession.placeProject") },
]);

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function onopen() {
  query = "";
  list.rest("first");
  onreopen();
}

function startingPoint(row: BranchRow): string {
  return row.kind === "pull" ? `origin/${row.name}` : row.name;
}

function startFrom(base: string, close: () => void) {
  value = base;
  branch = null;
  close();
}

function create(name: string, close: () => void) {
  branch = { name, origin: "typed" };
  close();
}

function commitTyped(close: () => void) {
  const resolved =
    offered === null ? query.trim() : resolveTypedBranch(query, knownBranches(offered.list));
  if (resolved === null || resolved === "") {
    close();
    return;
  }
  startFrom(resolved, close);
}

function onkeydown(event: KeyboardEvent, close: () => void) {
  if (event.key === "Escape") {
    close();
    return;
  }
  const active = rows.find((row) => optionId(row.index) === list.activeId);
  if (event.key === "Tab" && !event.shiftKey && active !== undefined) {
    event.preventDefault();
    event.stopPropagation();
    value = startingPoint(active);
    return;
  }
  list.keydown(event, () => commitTyped(close));
}

function deletionOf(local: LocalBranch | null): VerbCall | null {
  return sources === null || local === null ? null : worktreeDeleteBranchCall(sources.list, local);
}
</script>

<Picker
  label={t("newSession.base")}
  triggerLabel={shownBranch}
  fid="branch-popover"
  footFid="branch-foot"
  variant="outline"
  bind:open
  width={460}
  popoverGap={16}
  popoverShift={-1}
  chevron={false}
  align="start"
  {onopen}
>
  {#snippet content()}
    <Icon glyph={GitBranch} size={13} />
    <Text
      mono={named !== "" || knownBase !== "" || awaitingBase}
      size="sm"
      fontSize="var(--fs-11-5)"
      minWidth={restingOnBase ? baseFloor : undefined}
      align="start"
      truncate>{shownBranch}</Text
    >
    <Text tone="di" size="sm" weight={400}>
      {t(shared ? "newSession.isolation.shared" : "newSession.newWorktree")}
    </Text>
  {/snippet}
  {#snippet header({ close })}
    <Stack direction="row" gap={2} align="center" grow height="100%">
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
      <Segmented
        label={t("newSession.isolation")}
        options={placeOptions}
        value={shared ? "shared" : "worktree"}
        onselect={(place) => {
          shared = place === "shared";
        }}
      />
    </Stack>
  {/snippet}
  {#snippet panel({ close })}
    <Stack direction="column" height={status === "idle" ? undefined : "var(--branch-list-height)"}>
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
      <Listbox id={listId} label={t("newSession.branchSuggestions")} {list} filling>
        {#if created !== null}
          <ListboxOption
            id={optionId(createRowIndex)}
            index={createRowIndex}
            selected={false}
            inset={7}
            onchoose={() => create(created, close)}
          >
            <Icon glyph={GitBranchPlus} size={14} tone="pri-soft" />
            <Stack direction="column" grow>
              <Text size="md" leading="tight" truncate>
                <CodeRuns
                  source={t("newSession.branchCreate", { name: created })}
                  tone="fg"
                  fontSize="var(--fs-12)"
                />
              </Text>
              <Text size="xs" tone="di" leading="tight" truncate>
                <CodeRuns source={t("newSession.branchCreateFrom", { base: shownBase })} />
              </Text>
            </Stack>
            <Kbd decorative>{t("keys.enter")}</Kbd>
          </ListboxOption>
        {/if}
        {#each groups as group (group.kind)}
          <ListboxHeading dense>{t(groupHeadings[group.kind])}</ListboxHeading>
          {#each group.rows as row (row.name)}
            {@const deletion = row.kind === "local" ? deletionOf(row.local) : null}
            {#snippet option()}
              <ListboxOption
                id={optionId(row.index)}
                index={row.index}
                selected={branch === null && startingPoint(row) === value}
                inset={5}
                onchoose={() => startFrom(startingPoint(row), close)}
              >
                <BranchRowBody {row} defaultBranch={defaultName} {now} {sessionTitle} />
              </ListboxOption>
            {/snippet}
            {#if deletion === null}
              {@render option()}
            {:else}
              <RowWithAction flush within revealed main={option}>
                {#snippet action()}
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={TrashGlyph}
                    iconSize={12}
                    label={t("newSession.branchDeleteNamed", { name: row.name })}
                    onclick={() => ondelete(deletion)}
                  >
                    {t("newSession.branchDelete")}
                  </Button>
                {/snippet}
              </RowWithAction>
            {/if}
          {/each}
        {/each}
      </Listbox>
    </Stack>
  {/snippet}
  {#snippet footer()}
    <PaletteHint
      fid="branch-foot-choose"
      keys={[t("keys.enter")]}
      label={t(created === null ? "newSession.branchFootChoose" : "newSession.branchFootCreate")}
    />
    <PaletteHint fid="branch-foot-base" keys={[t("keys.tab")]} label={t("newSession.branchFootBase")} />
    {#if proposed !== null}
      <Spacer />
      <Button
        variant="plain"
        onclick={() => {
          branch = { name: proposed.branch, origin: "issue" };
          open = false;
        }}
      >
        <Stack direction="row" align="center" gapCss="var(--space-4)">
          <Icon glyph={CircleDot} size={12} tone="sage" />
          <Text size="xs" tone="di">{t("newSession.branchProposed", { number: proposed.number })}</Text>
          <Text fid="branch-foot-proposal" size="xs" tone="title" mono fontSize="var(--fs-11)" truncate>{proposed.branch}</Text>
        </Stack>
      </Button>
    {/if}
  {/snippet}
</Picker>
