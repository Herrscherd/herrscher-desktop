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
  type EntryPage,
  isVerdict,
  opensToAgent,
  parseDetail,
  parseInstances,
  parseOverview,
  parsePage,
  type Verdict,
} from "./gallery";
import {
  annotateArgv,
  type BankAddress,
  type EntryChange,
  type GalleryScope,
  type GallerySource,
  type GalleryWrite,
  ignoreArgv,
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
  proposedEntries,
  revisedChanges,
  type TriageProposal,
} from "./galleryTriage";
import { type Reading, reading } from "./listing";
import { failureOf } from "./reviewActions";

export interface StoreRefusal {
  file: string;
  failure: Failure;
}

export interface StoreOutcome {
  stored: number;
  refused: StoreRefusal[];
}

export type GalleryParams = Record<string, string>;

export type BankStanding = "loading" | "unreachable" | "absent" | "served";

interface PendingChange {
  entry: BankEntry;
  change: EntryChange;
  settled: Promise<boolean>;
}

function hashesOf(entries: readonly BankEntry[]): string[] {
  return entries.map((entry) => entry.image.hash);
}

function tagIn(change: EntryChange): string | undefined {
  return change.tag ?? change.untag;
}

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
  overviewFailed = $state(false);
  scope = $state.raw<GalleryScope>(wholeBank);
  query = $state("");
  entries = $state.raw<BankEntry[]>([]);
  listedScope = $state.raw<GalleryScope>(wholeBank);
  total = $state(0);
  detail = $state.raw<EntryDetail | null>(null);
  selectedId = $state<number | null>(null);
  proposals = $state.raw<TriageProposal[]>([]);
  lotEntries = $state.raw<BankEntry[]>([]);
  lotRead = $state(false);
  triageOpen = $state(false);
  loading = $state(true);
  storing = $state(false);
  deciding = $state(false);
  failure = $state.raw<Failure | null>(null);
  actionFailure = $state.raw<Failure | null>(null);
  backends = $state.raw<string[]>([]);
  edits = $state.raw<ReadonlyMap<number, Decision>>(new Map());
  pending = $state.raw<readonly PendingChange[]>([]);

  readonly family: string;
  readonly #writable: readonly string[];
  readonly #language: Language;
  readonly #images: GalleryImages;
  #covers: readonly string[] = [];
  #next: string | null = null;
  #searches = 0;
  #shows = 0;
  #lots = 0;
  #writes = 0;
  #pagedSearch = 0;
  #departures = 0;
  #nearFrom = -pageSize;
  #nearTo = 2 * pageSize;
  #lotReading: Promise<void> = Promise.resolve();
  #storage: Promise<StoreOutcome | null> = Promise.resolve(null);
  #annotations: Promise<boolean> = Promise.resolve(true);

  constructor(source: GallerySource, language: Language, params: GalleryParams) {
    this.family = source.family;
    this.#writable = source.writes;
    this.#language = language;
    this.#images = new GalleryImages(language);
    this.scope = scopeFrom(params);
    this.bank = params.bank ?? "";
    const entry = Number(params.entry ?? "");
    this.selectedId = Number.isInteger(entry) && entry > 0 ? entry : null;
    this.triageOpen = params.triage === "open";
  }

  offers(write: GalleryWrite): boolean {
    return this.#writable.includes(write);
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

  get standing(): BankStanding {
    if (this.failure !== null || (this.overview === null && this.overviewFailed)) {
      return "unreachable";
    }
    if (this.overview !== null) {
      return "served";
    }
    return this.loading || this.bank !== "" ? "loading" : "absent";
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

  get unseenChanges(): number {
    const changes = this.proposal?.changes ?? [];
    return changes.length - this.proposed(this.lotEntries).length;
  }

  proposed(entries: readonly BankEntry[]): BankEntry[] {
    return proposedEntries(this.proposal?.changes ?? [], entries).map(({ entry }) => entry);
  }

  get busy(): boolean {
    return this.storing || this.deciding;
  }

  get canApply(): boolean {
    return !this.busy && this.pending.length === 0 && !this.lacksImages;
  }

  get lacksImages(): boolean {
    return this.lotRead && this.unseenChanges > 0;
  }

  async start(): Promise<void> {
    const listed = await this.#read(instancesArgv(this.family), parseInstances, "list");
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
    this.actionFailure = null;
    this.overviewFailed = false;
    this.loading = true;
    await this.start();
  }

  narrow(change: Partial<GalleryScope>): void {
    this.query = change.find ?? this.query;
    this.scope = { ...this.scope, ...change, find: this.query };
    this.closeDetail();
    this.leaveTriage();
    void this.search();
  }

  goTo(place: Partial<GalleryScope>): void {
    this.narrow({ ...wholeBank, order: this.scope.order, find: this.query, ...place });
  }

  async search(): Promise<void> {
    this.#searches += 1;
    this.#next = null;
    const attempt = this.#searches;
    const scope = this.scope;
    const read = await this.#read(
      searchArgv(this.address, scope, pageSize, ""),
      parsePage,
      "search",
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
    this.listedScope = scope;
    this.total = read.value.total;
    this.#next = read.value.next;
    this.#nearFrom = -pageSize;
    this.#nearTo = 2 * pageSize;
    this.#showNear([]);
  }

  async loadMore(): Promise<void> {
    const attempt = this.#searches;
    if (this.#next === null || this.#pagedSearch === attempt) {
      return;
    }
    this.#pagedSearch = attempt;
    const read = await this.#read(
      searchArgv(this.address, this.scope, pageSize, this.#next),
      parsePage,
      "search",
    );
    if (attempt !== this.#searches) {
      return;
    }
    this.#pagedSearch = 0;
    if (!read.ok) {
      this.actionFailure = read.failure;
      return;
    }
    this.entries = [...this.entries, ...read.value.entries];
    this.#next = read.value.next;
    this.#request(this.#nearEntries());
  }

  look(from: number, to: number): void {
    const visible = this.entries.slice(from, to);
    const nearFrom = (Math.floor(from / pageSize) - 1) * pageSize;
    const nearTo = (Math.ceil(to / pageSize) + 1) * pageSize;
    if (nearFrom !== this.#nearFrom || nearTo !== this.#nearTo) {
      this.#nearFrom = nearFrom;
      this.#nearTo = nearTo;
      this.#showNear(visible);
    } else {
      this.#images.hasten(hashesOf(visible));
    }
  }

  async show(id: number): Promise<void> {
    this.selectedId = id;
    this.#shows += 1;
    const attempt = this.#shows;
    const read = await this.#read(showArgv(this.address, id), parseDetail, "show");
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

  statusOf(entry: BankEntry): Verdict {
    return this.#pendingFor(entry, "status")?.change.status ?? entry.verdict;
  }

  ratingOf(entry: BankEntry): number {
    return this.#pendingFor(entry, "rating")?.change.rating ?? entry.rating;
  }

  annotate(entry: BankEntry, change: EntryChange): Promise<boolean> {
    const repeated = this.#sameTagPending(entry, change);
    if (repeated !== undefined) {
      return repeated.settled;
    }
    if (this.pending.length === 0) {
      this.actionFailure = null;
    }
    const asked: PendingChange = {
      entry,
      change,
      settled: this.#annotations.then(() => this.#settle(asked)),
    };
    this.pending = [...this.pending, asked];
    this.#annotations = asked.settled;
    return asked.settled;
  }

  #pendingFor(entry: BankEntry, field: "status" | "rating"): PendingChange | undefined {
    return this.pending.findLast(
      (item) => item.entry.id === entry.id && item.change[field] !== undefined,
    );
  }

  #sameTagPending(entry: BankEntry, change: EntryChange): PendingChange | undefined {
    const name = tagIn(change);
    if (name === undefined) {
      return undefined;
    }
    const last = this.pending.findLast(
      (item) => item.entry.id === entry.id && tagIn(item.change) === name,
    );
    return last?.change.tag === change.tag ? last : undefined;
  }

  #isSuperseded(asked: PendingChange): boolean {
    return (["status", "rating"] as const).some((field) => {
      const last = this.#pendingFor(asked.entry, field);
      return asked.change[field] !== undefined && last !== asked;
    });
  }

  async #settle(asked: PendingChange): Promise<boolean> {
    const settled = this.#isSuperseded(asked) || (await this.#write(asked));
    this.pending = this.pending.filter((item) => item !== asked);
    if (this.pending.length === 0) {
      void this.#loadOverview();
    }
    return settled;
  }

  async #write({ entry, change }: PendingChange): Promise<boolean> {
    const read = await reading(
      annotateArgv(this.address, lotOf(entry), entry.id, change),
      this.#language,
      parseDetail,
      `${this.family} annotate`,
    );
    this.#writes += 1;
    if (!read.ok) {
      this.actionFailure = read.failure;
      return false;
    }
    const written = read.value;
    this.entries = this.entries.map((item) => (item.id === entry.id ? written.entry : item));
    if (this.selectedId === entry.id) {
      this.detail = written;
      this.#request(written.near);
    }
    return true;
  }

  async store(lot: string, files: readonly string[]): Promise<StoreOutcome | null> {
    if (this.busy) {
      return null;
    }
    this.#storage = this.#storeEach(lot, files);
    return this.#storage;
  }

  async #storeEach(lot: string, files: readonly string[]): Promise<StoreOutcome> {
    this.storing = true;
    this.actionFailure = null;
    const refused: StoreRefusal[] = [];
    for (const file of files) {
      const failure = await this.#perform(storeArgv(this.address, lot, file));
      if (failure !== null) {
        refused.push({ file, failure });
      }
    }
    const stored = files.length - refused.length;
    this.actionFailure = refused[0]?.failure ?? null;
    this.#writes += 1;
    this.storing = false;
    if (stored > 0) {
      await Promise.all([this.#loadOverview(), this.search()]);
    }
    return { stored, refused };
  }

  openTriage(): void {
    this.closeDetail();
    this.triageOpen = true;
    void this.#readLot();
  }

  leaveTriage(): void {
    this.#departures += 1;
    this.triageOpen = false;
    this.edits = new Map();
    this.#forgetLot();
    this.#images.keepOnly(this.#hashesInView());
  }

  revise(id: number, verdict: Decision): void {
    if (!this.deciding) {
      this.edits = new Map([...this.edits, [id, verdict]]);
    }
  }

  async applyTriage(): Promise<void> {
    const proposal = this.proposal;
    if (proposal === null || !this.canApply) {
      return;
    }
    const departures = this.#departures;
    const stands = () => departures === this.#departures && this.proposal?.id === proposal.id;
    await this.#lotReading;
    if (!this.lotRead && stands()) {
      await this.#readLot();
    }
    while (stands() && (this.storing || this.pending.length > 0)) {
      await Promise.all([this.#storage, this.#annotations]);
    }
    if (!stands() || !this.lotRead || !this.canApply) {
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
      )) && (await this.#decide(ignoreArgv(this.family, proposal.id)));
    if (written && this.proposal?.id === proposal.id) {
      this.leaveTriage();
    }
    await this.refresh();
  }

  async dropTriage(): Promise<void> {
    const proposal = this.proposal;
    if (proposal === null || this.busy) {
      return;
    }
    this.#departures += 1;
    if (await this.#decide(ignoreArgv(this.family, proposal.id))) {
      if (this.proposal?.id === proposal.id) {
        this.leaveTriage();
      }
      await this.#loadProposals();
    }
  }

  async #decide(argv: string[]): Promise<boolean> {
    this.deciding = true;
    this.actionFailure = await this.#perform(argv);
    this.#writes += 1;
    this.deciding = false;
    return this.actionFailure === null;
  }

  async #perform(argv: string[]): Promise<Failure | null> {
    return failureOf(await runCommand(argv, this.#language));
  }

  async #read<T>(
    argv: string[],
    parse: (text: string) => T | null,
    operation: string,
  ): Promise<Reading<T>> {
    for (;;) {
      const writes = this.#writes;
      const read = await reading(argv, this.#language, parse, `${this.family} ${operation}`);
      if (writes === this.#writes) {
        return read;
      }
    }
  }

  async #loadOverview(): Promise<void> {
    const read = await this.#read(overviewArgv(this.address), parseOverview, "overview");
    this.overviewFailed = !read.ok;
    if (!read.ok) {
      this.actionFailure = read.failure;
      return;
    }
    this.overview = read.value;
  }

  async #loadProposals(): Promise<void> {
    if (!this.offers("triage")) {
      return;
    }
    const read = await this.#read(proposalsArgv(this.family), parseProposals, "proposals");
    if (!read.ok) {
      this.actionFailure = read.failure;
      return;
    }
    this.proposals = read.value;
    if (this.showsTriage) {
      await this.#readLot();
    }
  }

  #forgetLot(): void {
    this.#lots += 1;
    this.lotEntries = [];
    this.lotRead = false;
  }

  #readLot(): Promise<void> {
    this.#lotReading = this.#loadLot();
    return this.#lotReading;
  }

  async #loadLot(): Promise<void> {
    this.#forgetLot();
    const attempt = this.#lots;
    const { project, collection } = this.scope;
    const lot = { ...wholeBank, project, collection };
    let after: string | null = "";
    while (after !== null) {
      const read: Reading<EntryPage> = await this.#read(
        searchArgv(this.address, lot, lotSize, after),
        parsePage,
        "search",
      );
      if (attempt !== this.#lots) {
        return;
      }
      if (!read.ok) {
        this.actionFailure = read.failure;
        return;
      }
      this.lotEntries = [...this.lotEntries, ...read.value.entries];
      this.#request(this.proposed(read.value.entries));
      after = read.value.next;
    }
    this.lotRead = true;
  }

  covers(hashes: readonly string[]): void {
    this.#covers = hashes;
    this.#images.want(this.address, hashes);
  }

  #nearEntries(): BankEntry[] {
    return this.entries.slice(Math.max(0, this.#nearFrom), this.#nearTo);
  }

  #showNear(first: readonly BankEntry[]): void {
    this.#images.keepOnly(this.#hashesInView());
    this.#request([...first, ...this.#nearEntries()]);
  }

  #hashesInView(): string[] {
    const near = this.detail === null ? [] : [this.detail.entry, ...this.detail.near];
    const entries = [...this.#nearEntries(), ...this.proposed(this.lotEntries), ...near];
    return [...this.#covers, ...hashesOf(entries)];
  }

  #request(entries: readonly BankEntry[]): void {
    this.#images.want(this.address, hashesOf(entries));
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
