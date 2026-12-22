import { type Failure, runCommand } from "../daemon";
import type { Language } from "../i18n";
import { loadAgents } from "./creation";
import {
  agentsWithAccess,
  type BankEntry,
  type BankInstance,
  type BankOverview,
  type Decision,
  type EntryDetail,
  isVerdict,
  opensToAgent,
  parseDetail,
  parseInstances,
  parseOverview,
  parsePage,
} from "./gallery";
import {
  annotateArgv,
  type BankAddress,
  decideArgv,
  type EntryChange,
  type GalleryScope,
  instancesArgv,
  lotOf,
  lotSize,
  overviewArgv,
  pageSize,
  proposalsArgv,
  type RatingFloor,
  searchArgv,
  showArgv,
  storeArgv,
  triageArgv,
  wholeBank,
} from "./galleryArgv";
import { GalleryImages } from "./galleryImages.svelte";
import {
  changesJson,
  parseProposals,
  proposalFor,
  revisedChanges,
  type TriageProposal,
} from "./galleryTriage";
import { reading } from "./listing";
import { failureOf } from "./reviewActions";

export type GalleryParams = Record<string, string>;

const ratingFloors: readonly string[] = ["0", "1", "2", "3", "4", "5"];

function isRatingFloor(value: string): value is RatingFloor {
  return ratingFloors.includes(value);
}

function scopeFrom(params: GalleryParams): GalleryScope {
  const status = params.status ?? "";
  const rating = params.rating ?? "";
  return {
    ...wholeBank,
    project: params.project ?? "",
    collection: params.collection ?? "",
    verdict: isVerdict(status) ? status : "",
    rating: isRatingFloor(rating) ? rating : "0",
    generator: params.generator ?? "",
    tag: params.tag ?? "",
  };
}

export class Gallery {
  instances = $state.raw<BankInstance[]>([]);
  bank = $state("");
  overview = $state.raw<BankOverview | null>(null);
  scope = $state.raw<GalleryScope>(wholeBank);
  entries = $state.raw<BankEntry[]>([]);
  total = $state(0);
  detail = $state.raw<EntryDetail | null>(null);
  selectedId = $state<number | null>(null);
  proposals = $state.raw<TriageProposal[]>([]);
  lotEntries = $state.raw<BankEntry[]>([]);
  triageOpen = $state(false);
  loading = $state(true);
  busy = $state(false);
  failure = $state.raw<Failure | null>(null);
  actionFailure = $state.raw<Failure | null>(null);
  backends = $state.raw<string[]>([]);
  edits = $state.raw<ReadonlyMap<number, Decision>>(new Map());

  readonly family: string;
  readonly #language: Language;
  readonly #images: GalleryImages;
  #covers: readonly string[] = [];
  #next: number | null = null;
  #searches = 0;
  #shows = 0;
  #loadingMore = false;

  constructor(family: string, language: Language, params: GalleryParams) {
    this.family = family;
    this.#language = language;
    this.#images = new GalleryImages(language);
    this.scope = scopeFrom(params);
    this.bank = params.bank ?? "";
    const entry = Number(params.entry ?? "");
    this.selectedId = Number.isInteger(entry) && entry > 0 ? entry : null;
    this.triageOpen = params.triage === "open";
  }

  get images(): Record<string, string> {
    return this.#images.shown;
  }

  get sortAgent(): string {
    return this.instance === null ? "" : (agentsWithAccess(this.instance)[0] ?? "");
  }

  get address(): BankAddress {
    return { family: this.family, bank: this.bank };
  }

  get instance(): BankInstance | null {
    return this.instances.find((item) => item.name === this.bank) ?? null;
  }

  get lot(): string {
    return this.scope.collection === "" ? "" : lotOf(this.scope);
  }

  get proposal(): TriageProposal | null {
    return this.lot === "" ? null : proposalFor(this.proposals, this.bank, this.lot);
  }

  get showsTriage(): boolean {
    return this.triageOpen && this.proposal !== null;
  }

  async start(): Promise<void> {
    const listed = await reading(
      instancesArgv(this.family),
      this.#language,
      parseInstances,
      `${this.family} list`,
    );
    if (!listed.ok) {
      this.failure = listed.failure;
      this.loading = false;
      return;
    }
    this.instances = listed.value;
    if (this.instance === null) {
      this.bank = listed.value[0]?.name ?? "";
    }
    await Promise.all([this.refresh(), this.#loadBackends()]);
  }

  async refresh(): Promise<void> {
    if (this.bank === "") {
      this.loading = false;
      return;
    }
    await Promise.all([
      this.#loadOverview(),
      this.#loadProposals(),
      this.search(),
      this.selectedId === null ? Promise.resolve() : this.show(this.selectedId),
    ]);
  }

  async retry(): Promise<void> {
    this.failure = null;
    this.loading = true;
    await this.start();
  }

  narrow(change: Partial<GalleryScope>): void {
    this.scope = { ...this.scope, ...change };
    this.closeDetail();
    this.leaveTriage();
    void this.search();
    if (this.proposal !== null) {
      void this.#loadLot();
    }
  }

  goTo(place: Partial<GalleryScope>): void {
    this.narrow({ ...wholeBank, order: this.scope.order, find: this.scope.find, ...place });
  }

  async search(): Promise<void> {
    this.#searches += 1;
    const attempt = this.#searches;
    const read = await reading(
      searchArgv(this.address, this.scope, pageSize, 0),
      this.#language,
      parsePage,
      `${this.family} search`,
    );
    if (attempt !== this.#searches) {
      return;
    }
    this.loading = false;
    if (!read.ok) {
      this.failure = read.failure;
      return;
    }
    this.failure = null;
    this.entries = read.value.entries;
    this.total = read.value.total;
    this.#next = read.value.next;
    this.#images.keepOnly(this.#hashesInView());
    this.#request(read.value.entries);
  }

  async loadMore(): Promise<void> {
    if (this.#next === null || this.#loadingMore) {
      return;
    }
    this.#loadingMore = true;
    const attempt = this.#searches;
    const read = await reading(
      searchArgv(this.address, this.scope, pageSize, this.#next),
      this.#language,
      parsePage,
      `${this.family} search`,
    );
    this.#loadingMore = false;
    if (attempt !== this.#searches) {
      return;
    }
    if (!read.ok) {
      this.actionFailure = read.failure;
      return;
    }
    const known = new Set(this.entries.map((entry) => entry.id));
    this.entries = [...this.entries, ...read.value.entries.filter((entry) => !known.has(entry.id))];
    this.#next = read.value.next;
    this.#request(read.value.entries);
  }

  async show(id: number): Promise<void> {
    this.selectedId = id;
    this.#shows += 1;
    const attempt = this.#shows;
    const read = await reading(
      showArgv(this.address, id),
      this.#language,
      parseDetail,
      `${this.family} show`,
    );
    if (attempt !== this.#shows) {
      return;
    }
    if (!read.ok) {
      this.actionFailure = read.failure;
      this.closeDetail();
      return;
    }
    this.detail = read.value;
    this.#request([read.value.entry, ...read.value.near]);
  }

  closeDetail(): void {
    this.#shows += 1;
    this.selectedId = null;
    this.detail = null;
  }

  neighbour(among: readonly BankEntry[], step: 1 | -1): BankEntry | null {
    const index = among.findIndex((entry) => entry.id === this.selectedId);
    return index < 0 ? null : (among[index + step] ?? null);
  }

  async annotate(entry: BankEntry, change: EntryChange): Promise<void> {
    if (this.busy) {
      return;
    }
    this.busy = true;
    this.actionFailure = null;
    const read = await reading(
      annotateArgv(this.address, lotOf(entry), entry.id, change),
      this.#language,
      parseDetail,
      `${this.family} annotate`,
    );
    this.busy = false;
    if (!read.ok) {
      this.actionFailure = read.failure;
      return;
    }
    const written = read.value;
    this.entries = this.entries.map((item) => (item.id === entry.id ? written.entry : item));
    if (this.selectedId === entry.id) {
      this.detail = written;
      this.#request(written.near);
    }
    await this.#loadOverview();
  }

  async store(lot: string, files: readonly string[]): Promise<number | null> {
    if (this.busy) {
      return null;
    }
    this.busy = true;
    this.actionFailure = null;
    let stored = 0;
    for (const file of files) {
      const failure = await this.#perform(storeArgv(this.address, lot, file));
      if (failure !== null) {
        this.actionFailure = failure;
        break;
      }
      stored += 1;
    }
    this.busy = false;
    if (stored > 0) {
      await Promise.all([this.#loadOverview(), this.search()]);
    }
    return stored;
  }

  openTriage(): void {
    this.closeDetail();
    this.triageOpen = true;
    void this.#loadLot();
  }

  leaveTriage(): void {
    this.triageOpen = false;
    this.edits = new Map();
  }

  revise(id: number, verdict: Decision): void {
    this.edits = new Map([...this.edits, [id, verdict]]);
  }

  async applyTriage(): Promise<void> {
    const proposal = this.proposal;
    if (proposal === null || this.busy) {
      return;
    }
    const written =
      (await this.#decide(
        triageArgv(
          this.address,
          proposal.lot,
          changesJson(revisedChanges(proposal.changes, this.edits)),
          proposal.summary,
          proposal.session,
        ),
      )) && (await this.#decide(decideArgv(this.family, "ignore", proposal.id)));
    if (written) {
      this.leaveTriage();
    }
    await this.refresh();
  }

  async dropTriage(): Promise<void> {
    const proposal = this.proposal;
    if (proposal === null || this.busy) {
      return;
    }
    if (await this.#decide(decideArgv(this.family, "ignore", proposal.id))) {
      this.leaveTriage();
      await this.#loadProposals();
    }
  }

  async #decide(argv: string[]): Promise<boolean> {
    this.busy = true;
    this.actionFailure = await this.#perform(argv);
    this.busy = false;
    return this.actionFailure === null;
  }

  async #perform(argv: string[]): Promise<Failure | null> {
    return failureOf(await runCommand(argv, this.#language));
  }

  async #loadOverview(): Promise<void> {
    const read = await reading(
      overviewArgv(this.address),
      this.#language,
      parseOverview,
      `${this.family} overview`,
    );
    if (!read.ok) {
      this.failure = read.failure;
      return;
    }
    this.overview = read.value;
  }

  async #loadProposals(): Promise<void> {
    const read = await reading(
      proposalsArgv(this.family),
      this.#language,
      parseProposals,
      `${this.family} proposals`,
    );
    if (!read.ok) {
      this.actionFailure = read.failure;
      return;
    }
    this.proposals = read.value;
    if (this.proposal !== null) {
      await this.#loadLot();
    }
  }

  async #loadLot(): Promise<void> {
    const { project, collection } = this.scope;
    const read = await reading(
      searchArgv(this.address, { ...wholeBank, project, collection }, lotSize, 0),
      this.#language,
      parsePage,
      `${this.family} search`,
    );
    if (project !== this.scope.project || collection !== this.scope.collection) {
      return;
    }
    if (!read.ok) {
      this.actionFailure = read.failure;
      return;
    }
    this.lotEntries = read.value.entries;
    if (this.showsTriage) {
      this.#request(read.value.entries);
    }
  }

  covers(hashes: readonly string[]): void {
    this.#covers = hashes;
    this.#images.want(this.address, hashes);
  }

  #hashesInView(): string[] {
    const near = this.detail === null ? [] : [this.detail.entry, ...this.detail.near];
    const entries = [...this.entries, ...this.lotEntries, ...near];
    return [...this.#covers, ...entries.map((entry) => entry.image.hash)];
  }

  #request(entries: readonly BankEntry[]): void {
    this.#images.want(
      this.address,
      entries.map((entry) => entry.image.hash),
    );
  }

  async #loadBackends(): Promise<void> {
    const instance = this.instance;
    const listed = await loadAgents(this.#language);
    if (instance === null || !listed.ok) {
      return;
    }
    const backends = listed.items
      .filter((agent) => agent.backend !== "" && opensToAgent(instance, agent.name))
      .map((agent) => agent.backend);
    this.backends = [...new Set(backends)];
  }
}
