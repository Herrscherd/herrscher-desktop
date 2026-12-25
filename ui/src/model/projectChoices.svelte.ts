import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { type BranchChoices, branchPickerStatus, projectLoader } from "./branchChoices";
import type { BranchSources } from "./branchSuggestions";
import { loadBranches, loadIssues, loadPulls, loadWorktrees } from "./creation";
import type { ForgeIssue, ForgePull } from "./forge";
import type { Listing } from "./listing";
import type { WorktreeRow } from "./worktrees";

export class ProjectChoices {
  #project = $state("");
  #branches = $state.raw<BranchChoices>(null);
  #worktrees = $state.raw<Listing<WorktreeRow> | null>(null);
  #issues = $state.raw<Listing<ForgeIssue> | null>(null);
  #pulls = $state.raw<Listing<ForgePull> | null>(null);

  readonly status = $derived(branchPickerStatus(this.#project, this.#branches));
  readonly issues = $derived(itemsOf(this.#issues));
  readonly sources = $derived.by<BranchSources | null>(() =>
    this.#branches?.ok
      ? {
          list: this.#branches.value,
          worktrees: itemsOf(this.#worktrees),
          pulls: itemsOf(this.#pulls),
        }
      : null,
  );
  readonly failure = $derived(
    [this.#worktrees, this.#issues, this.#pulls].map(breakdownOf).find((found) => found !== null) ??
      null,
  );

  readonly #loaders;

  constructor(language: Language) {
    this.#loaders = [
      projectLoader(
        (project) => loadBranches(language, project),
        (next) => {
          this.#branches = next;
        },
      ),
      projectLoader(
        () => loadWorktrees(language),
        (next) => {
          this.#worktrees = next;
        },
      ),
      projectLoader(
        (project) => loadIssues(language, project),
        (next) => {
          this.#issues = next;
        },
      ),
      projectLoader(
        (project) => loadPulls(language, project),
        (next) => {
          this.#pulls = next;
        },
      ),
    ];
  }

  clear(project: string) {
    this.#project = project;
    for (const loader of this.#loaders) {
      loader.clear();
    }
  }

  async load() {
    const project = this.#project;
    await Promise.all(this.#loaders.map((loader) => loader.request(project)));
  }
}

function itemsOf<T>(listing: Listing<T> | null): readonly T[] {
  return listing?.ok ? listing.items : [];
}

function breakdownOf(listing: Listing<unknown> | null): Failure | null {
  return listing === null || listing.ok || listing.failure.code === "command_refused"
    ? null
    : listing.failure;
}
