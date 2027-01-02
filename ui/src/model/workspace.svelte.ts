import {
  type CommandOutcome,
  type EventFollow,
  type Failure,
  followEvents,
  startDaemon,
} from "../daemon";
import { type Language, type Translate, translator } from "../i18n";
import { type NoticeSound, playNoticeSound } from "../lib/noticeSound";
import { callOf, type DaemonCall, read, reply, sendCall, type VerbCall } from "../verbs/call";
import {
  sessionArchive,
  sessionInterrupt,
  sessionSend,
  sessionSetAccount,
  sessionSetBudget,
  sessionSetMode,
} from "../verbs/catalog";
import {
  type AccountIdentities,
  loadAccountIdentities,
  noIdentities,
  withIdentities,
} from "./accountIdentity";
import {
  type ApprovalDetails,
  type ApprovalScope,
  approvalAnswerCall,
  approvalFrom,
  approvalRemainingMs,
  type GrantedToday,
  grantedCall,
  grantedTodayOf,
  isWaitingForApproval,
  unshownRequesterOf,
  withApprovalDeadline,
  withApprovalRisk,
  withoutApproval,
  withoutVanished,
} from "./approval";
import type { Attachments } from "./attachments.svelte";
import { isDue } from "./cadence";
import { isCapPause, raisedCostCap } from "./cap";
import { ChannelDraft, type ChannelRefusal, type Undelivered } from "./channelDraft.svelte";
import { DaemonClock } from "./clock.svelte";
import { Draft } from "./draft.svelte";
import { spareEngineOf, switchAndResumeCall } from "./engineSwitch";
import {
  type ApprovalRisk,
  type DecodedEvent,
  decodeEventLine,
  type EventFrame,
  isAppFeedLine,
  sessionOf,
} from "./eventFrame";
import {
  daemonInstantOf,
  emptyTranscript,
  foldEvent,
  isTurnRunning,
  type Transcript,
} from "./events";
import { failureDetail } from "./failure";
import { type FollowMode, followCall, type GatewayRow } from "./follow";
import type { GatewayCheck } from "./gateways";
import { GrantRules } from "./grantRules.svelte";
import type { BadgeKind, SessionSignals } from "./groups";
import { HealthSource } from "./health.svelte";
import { type HostRow, hostRowsVerb, parseHostRows } from "./hosts";
import { type Reading, readingOutcome } from "./listing";
import { followedStorageKey, nameSetStorage, readNames, toggleName, writeNames } from "./nameSets";
import { type SessionDraft, sessionCreation, sessionNameFor } from "./newSession";
import {
  announcePending,
  appendNotification,
  approvalNotifications,
  dismissToast,
  enqueueToast,
  eventOf,
  feedOf,
  fleetNotificationOf,
  isAudible,
  isRecent,
  markAllRead,
  markRead,
  type Notification,
  sameAnnouncement,
  sessionNotificationOf,
  type ToastEntry,
  testNotification,
  unreadCount,
  visibleToast,
} from "./notifications";
import {
  type Approval,
  type Overview,
  parseApprovals,
  parseOverview,
  parseSessionInfo,
  parseUsageInstant,
  type SessionInfo,
  sessionInfoVerb,
  sessionOverviewVerb,
} from "./overview";
import {
  noticeListVerb,
  type PastAnnouncement,
  pastAnnouncementsOf,
  pastNotificationsOf,
} from "./pastNotices";
import { type Person, whoamiVerb } from "./person";
import {
  type PullRequest,
  type PullRequestCheck,
  type PullRequestDetails,
  parseChecks,
  parsePullRequestDetails,
  parsePullRequestShow,
  pullRequestDetailsVerb,
  pullRequestShowVerb,
} from "./pr";
import { approveListVerb } from "./privacy";
import { AgentDrafts } from "./profileDraft.svelte";
import { type ProjectRow, parseProjectList, projectListVerb } from "./projects";
import { type AccountLimits, parseUsageLimits } from "./providers";
import { type HeldMessage, type QueuedMessage, queuedTexts, settleQueued } from "./queue";
import { QuietSource } from "./quietHours.svelte";
import {
  followRetryDelay,
  retriesAutomatically,
  retryDelay,
  startPollInterval,
  startPolls,
} from "./reconnect";
import { checksVerb, sendToAgent } from "./reviewActions";
import { parseSchedules, type ScheduleRow, scheduleListVerb } from "./schedules";
import { SentCopies } from "./sentCopies";
import { type SessionMode, sessionGetModeVerb } from "./sessionMode";
import { type Session, type SessionListing, sessionListVerb, withTitles } from "./sessions";
import { readSignal, type SignalFault, type SignalName, type SignalReading } from "./signals";
import { type DailySpend, dailySpendVerb, parseDailySpend, spendOfLocalDay } from "./spend";
import { attachmentsParam, type StagedFile } from "./stagedCopies";
import { parentChain } from "./subagents";
import { sendNowCall, type WaitingLine, waitingLines } from "./waiting";
import { WaitingMessages } from "./waitingMessages.svelte";

export type { HeldMessage, QueuedMessage } from "./queue";
export type { SignalFault, SignalName } from "./signals";

export interface Outage {
  failure: Failure;
  since: number;
  attempt: number;
  retryAt: number;
  retrying: boolean;
}

export type Connection =
  | { state: "checking" }
  | { state: "starting"; outage: Outage | null }
  | { state: "online" }
  | ({ state: "offline" } & Outage);

export type CreateOutcome =
  | { kind: "created"; name: string }
  | { kind: "refused"; reason: string }
  | { kind: "failed"; failure: Failure };

export type RefusedAction =
  | "interrupt"
  | "editWaiting"
  | "sendWaitingNow"
  | "revoke"
  | "raiseCap"
  | "switchEngine"
  | "stopHere";

export type SendNotice = { session: string; about?: RefusedAction } & (
  | { kind: "refused"; reason: string }
  | { kind: "failed"; failure: Failure }
);

type SessionFetch = { ok: true; listing: SessionListing } | { ok: false; failure: Failure };

export type ChecksView =
  | { kind: "loaded"; checks: PullRequestCheck[] }
  | { kind: "unavailable"; reason: string | null };

export type DetailsView =
  | { kind: "loaded"; details: PullRequestDetails }
  | { kind: "unavailable"; reason: string | null };

export type PullRequestView =
  | { kind: "loading" }
  | { kind: "loaded"; pr: PullRequest; details: DetailsView; checks: ChecksView }
  | { kind: "unrecorded" }
  | { kind: "unavailable"; reason: string | null };

const signalPollMilliseconds = 5000;
const projectListMilliseconds = 60000;
const grantedMilliseconds = 60000;
const personMilliseconds = 60000;
const identitiesMilliseconds = 60000;
const quietMilliseconds = 60000;
const pullRequestPollMilliseconds = 30000;
const unknownEventTypeLimit = 16;
const followSteadyMilliseconds = 30000;
const followFailureThreshold = 3;

const noRefusal: Undelivered = [];

function keptDraft<Kept extends Draft>(
  drafts: Map<string, Kept>,
  key: string,
  open: () => Kept,
): Kept {
  const kept = drafts.get(key) ?? open();
  drafts.set(key, kept);
  return kept;
}

const pause = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

function withoutKey<Value>(
  record: Readonly<Record<string, Value>>,
  name: string,
): Record<string, Value> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => key !== name));
}

export class Workspace {
  connection = $state<Connection>({ state: "checking" });
  everOnline = $state(false);
  now = $state(Date.now());

  get daemonNow(): number | null {
    return this.daemonClock.at(this.knownAt ?? this.now);
  }
  sessions = $state<Session[]>([]);
  sessionsSkipped = $state(0);
  selectedName = $state<string | null>(null);
  transcript = $state<Transcript>(emptyTranscript());
  followFailure = $state<Failure | null>(null);
  appFollowLost = $state(false);
  windowFocused = $state(false);
  turnsOnlyWhenAway = $state(true);
  noticeSound = $state<NoticeSound>("none");
  held = $state.raw<readonly HeldMessage[]>([]);
  #deliveringHeld = false;
  #heardAt = $state<number | null>(null);
  pending = $state<QueuedMessage[]>([]);
  #delivering = $state.raw<readonly HeldMessage[]>([]);
  #interrupting = $state.raw<ReadonlySet<string>>(new Set());
  raising = $state(false);
  switching = $state(false);
  #switchedEngines = $state.raw<Readonly<Record<string, string>>>({});
  stopping = $state(false);
  sendNotices = $state<Record<string, SendNotice>>({});
  mutedNotices = $state<readonly string[]>([]);
  overviews = $state.raw<Map<string, Overview>>(new Map());
  approvals = $state.raw<Approval[]>([]);
  approvalsReadAt = $state(0);
  approvalDetails = $state.raw<ApprovalDetails>({});
  answeringApproval = $state<string | null>(null);
  approvalNotice = $state<{ id: string; notice: SendNotice } | null>(null);
  sessionInfos = $state.raw<Map<string, SessionInfo>>(new Map());
  pullRequests = $state.raw<Record<string, PullRequestView>>({});
  version = $state("");
  readonly health = new HealthSource();
  readonly quiet = new QuietSource();
  readonly agentDrafts = new AgentDrafts();
  readonly grants: GrantRules;
  readonly waiting: WaitingMessages;
  get gatewayChecks(): GatewayCheck[] {
    return this.health.gatewayChecks;
  }
  dailySpend = $state.raw<DailySpend | null>(null);
  schedules = $state.raw<ScheduleRow[]>([]);
  projects = $state.raw<ProjectRow[]>([]);
  projectsReadAt = $state<number | null>(null);

  get spend24h(): number | null {
    return this.dailySpend?.cost ?? null;
  }

  get spendToday(): number | null {
    const now = this.daemonNow;
    if (this.dailySpend === null || now === null) {
      return null;
    }
    return spendOfLocalDay(this.dailySpend.buckets, now);
  }
  #accountLimits = $state.raw<AccountLimits[]>([]);
  #accountIdentities = $state.raw<AccountIdentities>(noIdentities);
  usageLimits = $derived(withIdentities(this.#accountLimits, this.#accountIdentities));
  hostRows = $state.raw<HostRow[]>([]);
  person = $state.raw<Person | null>(null);
  grantedToday = $state<GrantedToday | null>(null);
  #settledFaults = $state<Partial<Record<SignalName, SignalFault>>>({});
  get signalFaults(): Partial<Record<SignalName, SignalFault>> {
    const healthFault = this.health.fault;
    return healthFault === null
      ? this.#settledFaults
      : { ...this.#settledFaults, health: healthFault };
  }
  unknownEventTypes = $state<string[]>([]);
  malformedEvent = $state(false);
  readKeys = $state.raw<ReadonlySet<string>>(new Set());
  drawerOpen = $state(false);
  toasts = $state.raw<ToastEntry[]>([]);
  followedThreads = $state.raw<ReadonlySet<string>>(
    readNames(nameSetStorage(), followedStorageKey),
  );
  sessionModes = $state.raw<Readonly<Record<string, SessionMode>>>({});
  #received = $state.raw<readonly Notification[]>([]);
  #past = $state.raw<readonly Notification[]>([]);
  #pastStale = true;
  #pastLoaded = false;
  #shownConversation = $state<string | null>(null);

  readonly selected = $derived(
    this.sessions.find((session) => session.name === this.selectedName) ?? null,
  );

  readonly #draft = $derived(this.#draftOf(this.selectedName));

  get draft(): string {
    return this.#draft.text;
  }

  set draft(text: string) {
    this.#draft.text = text;
  }

  get attachments(): Attachments {
    return this.#draft.attachments;
  }

  readonly sending = $derived(
    this.#delivering.some((message) => message.session === this.selectedName),
  );

  readonly online = $derived(this.connection.state === "online");

  readonly knownAt = $derived(this.online ? null : this.#heardAt);

  readonly turnRunning = $derived(isTurnRunning(this.transcript));

  readonly notifications = $derived(
    feedOf<Notification>([
      ...approvalNotifications(
        this.approvals.filter(({ session }) => !this.#isShown(session)),
        this.approvalsReadAt,
      ),
      ...this.#past,
      ...this.#received,
    ]),
  );

  readonly unreadNotifications = $derived(unreadCount(this.notifications, this.readKeys));

  readonly toast = $derived(visibleToast(this.toasts, this.now));

  readonly visibleSendNotice = $derived(
    this.selectedName === null ? null : this.sendNoticeFor(this.selectedName),
  );

  sendNoticeFor(name: string): SendNotice | null {
    return this.sendNotices[name] ?? null;
  }

  readonly #unaddressed = new Draft();
  readonly #drafts = new Map<string, Draft>();
  readonly #channelDrafts = new Map<string, ChannelDraft>();
  readonly #sentCopies = new SentCopies();
  #follow: EventFollow | null = null;
  #appFollow: EventFollow | null = null;
  #flow: { live: boolean } | null = null;
  readonly daemonClock = new DaemonClock();
  #retryTimer: ReturnType<typeof setTimeout> | null = null;
  #clock: ReturnType<typeof setInterval> | null = null;
  #signalPoll: ReturnType<typeof setInterval> | null = null;
  #pullRequestPoll: ReturnType<typeof setInterval> | null = null;
  #sessionGeneration = 0;
  #signalGeneration = 0;
  #projectsFetchedAt: number | null = null;
  #personFetchedAt: number | null = null;
  #identitiesFetchedAt: number | null = null;
  #grantedFetchedAt: number | null = null;
  #quietFetchedAt: number | null = null;
  #pullRequestGenerations = new Map<string, number>();
  #pullRequestDetails = new Map<string, { number: number; details: PullRequestDetails }>();
  #watchedPullRequest: string | null = null;
  #watchedSessionHasPullRequest = false;
  #refreshesInFlight = 0;
  #eventRefreshing = false;
  #eventRefreshPending = false;
  #lifetime = 0;
  #notificationsSeeded = false;
  #announced = new Set<string>();
  #appFollowFailures = 0;
  #appFollowRetry: ReturnType<typeof setTimeout> | null = null;
  appFollowRefused = $state(false);
  #appFollowSteady: ReturnType<typeof setTimeout> | null = null;
  #disposed = false;
  readonly #language: Language;
  readonly #random: () => number;

  constructor(language: Language, random: () => number = Math.random) {
    this.#language = language;
    this.#random = random;
    this.grants = new GrantRules(language, (name, outcome) =>
      this.#applied(name, outcome, "revoke"),
    );
    this.waiting = new WaitingMessages(language, (name, outcome, about) =>
      this.#applied(name, outcome, about),
    );
  }

  async refresh() {
    this.#refreshesInFlight += 1;
    try {
      const fetched = await this.#loadSessions();
      if (fetched === null) {
        return;
      }
      this.#apply(fetched);
      if (this.online) {
        await this.#refreshSignals();
      }
    } finally {
      this.#refreshesInFlight -= 1;
    }
  }

  #requestEventRefresh() {
    if (this.#eventRefreshing) {
      this.#eventRefreshPending = true;
      return;
    }
    void this.#runEventRefreshes();
  }

  async #runEventRefreshes() {
    this.#eventRefreshing = true;
    try {
      do {
        this.#eventRefreshPending = false;
        await this.refresh();
      } while (this.#eventRefreshPending);
    } finally {
      this.#eventRefreshing = false;
    }
  }

  watchPullRequests(name: string | null, sessionHasPullRequest: boolean) {
    this.#watchedPullRequest = name;
    this.#watchedSessionHasPullRequest = sessionHasPullRequest;
    this.#stopPullRequestPoll();
    if (name === null || !this.online) {
      return;
    }
    void this.loadPullRequest(name);
    this.#startPullRequestPoll();
  }

  awaitingApproval(name: string): boolean {
    return this.approvalFor(name) !== null;
  }

  approvalFor(name: string): Approval | null {
    return approvalFrom(this.approvals, this.sessions, name);
  }

  unshownRequester(name: string, shown: BadgeKind): string | null {
    return unshownRequesterOf(this.approvals, this.sessions, name, shown);
  }

  approvalWaitMs(name: string): number | null {
    const approval = this.approvalFor(name);
    if (approval === null) {
      return null;
    }
    return Math.max(0, this.now - (this.approvalsReadAt - approval.ageMs));
  }

  approvalRemaining(approval: Approval): number {
    return approvalRemainingMs(
      approval,
      this.approvalsReadAt,
      this.approvalDetails[approval.id],
      this.now,
      this.daemonClock.at(this.now),
    );
  }

  approvalRisk(approval: Approval): ApprovalRisk | null {
    return this.approvalDetails[approval.id]?.risk ?? null;
  }

  async answerApproval(approval: Approval, scope: ApprovalScope, reason = "") {
    if (this.answeringApproval !== null) {
      return;
    }
    if (!this.online) {
      this.approvalNotice = {
        id: approval.id,
        notice: {
          session: approval.session,
          kind: "failed",
          failure: { code: "daemon_unreachable", detail: "" },
        },
      };
      return;
    }
    this.answeringApproval = approval.id;
    this.approvalNotice = null;
    const lifetime = this.#lifetime;
    try {
      const outcome = await sendCall(
        approvalAnswerCall(approval.id, scope, reason),
        this.#language,
      );
      if (!outcome.ok) {
        this.approvalNotice = {
          id: approval.id,
          notice: { session: approval.session, kind: "failed", failure: outcome.failure },
        };
        return;
      }
      if (outcome.reply.kind === "refused") {
        this.approvalNotice = {
          id: approval.id,
          notice: { session: approval.session, kind: "refused", reason: outcome.reply.reason },
        };
        return;
      }
      if (this.#outlived(lifetime)) {
        return;
      }
      this.#grantedFetchedAt = null;
      await this.refresh();
    } finally {
      this.answeringApproval = null;
    }
  }

  markNotificationRead(item: { key: string }) {
    this.readKeys = markRead(this.readKeys, [item.key]);
  }

  markAllNotificationsRead() {
    this.readKeys = markAllRead(this.readKeys, this.notifications);
  }

  showConversation(name: string): () => void {
    this.#shownConversation = name;
    return () => {
      if (this.#shownConversation === name) {
        this.#shownConversation = null;
      }
    };
  }

  #isShown(session: string): boolean {
    const shown = this.#shownConversation;
    return (
      session === shown || parentChain(this.sessions, session).some(({ name }) => name === shown)
    );
  }

  openNotification(item: { key: string; session: string }) {
    if (!this.online) {
      return;
    }
    this.select(item.session);
    this.markNotificationRead(item);
  }

  dismissToast(key: string) {
    this.toasts = dismissToast(this.toasts, key);
  }

  overviewOf(name: string): Overview | null {
    return this.overviews.get(name) ?? null;
  }

  signalsOf(name: string): SessionSignals {
    const overview = this.overviewOf(name)?.state ?? null;
    return {
      overview,
      awaiting: isWaitingForApproval(this.approvals, this.sessions, name, overview),
    };
  }

  infoOf(name: string): SessionInfo | null {
    return this.sessionInfos.get(name) ?? null;
  }

  async loadPullRequest(name: string) {
    const lifetime = this.#lifetime;
    const generation = (this.#pullRequestGenerations.get(name) ?? 0) + 1;
    this.#pullRequestGenerations.set(name, generation);
    if (this.pullRequests[name] === undefined) {
      this.pullRequests = { ...this.pullRequests, [name]: { kind: "loading" } };
    }
    const view = await this.#fetchPullRequest(name, lifetime);
    if (view === null || this.#pullRequestGenerations.get(name) !== generation) {
      return;
    }
    this.pullRequests = { ...this.pullRequests, [name]: view };
  }

  async reconnect() {
    const current = this.connection;
    if (current.state === "starting" || (current.state === "offline" && current.retrying)) {
      return;
    }
    this.appFollowRefused = false;
    if (current.state === "offline") {
      this.#cancelRetry();
      this.connection = { ...current, retrying: true };
    } else if (current.state !== "online") {
      this.connection = { state: "checking" };
    }
    await this.refresh();
    this.resumeAppFollow();
  }

  async start() {
    if (this.connection.state === "starting") {
      return;
    }
    const lifetime = this.#lifetime;
    this.#cancelRetry();
    this.connection = { state: "starting", outage: this.#outage() };
    const started = await startDaemon();
    if (this.#outlived(lifetime)) {
      return;
    }
    if (!started.ok) {
      this.#goOffline(started.failure);
      return;
    }
    let fetched = await this.#loadSessions();
    for (
      let poll = 1;
      poll < startPolls &&
      fetched !== null &&
      !fetched.ok &&
      retriesAutomatically(fetched.failure.code);
      poll += 1
    ) {
      await pause(startPollInterval);
      if (this.#outlived(lifetime)) {
        return;
      }
      fetched = await this.#loadSessions();
    }
    if (fetched !== null) {
      this.#apply(fetched);
    }
  }

  select(name: string) {
    if (name === this.selectedName || !this.online) {
      return;
    }
    this.close();
    this.selectedName = name;
    this.#followFrom(name, 0);
  }

  close() {
    this.#stopFollow();
    this.selectedName = null;
    this.transcript = emptyTranscript();
    this.followFailure = null;
    this.grants.clear();
    this.waiting.close();
    this.pending = [];
    this.unknownEventTypes = [];
    this.malformedEvent = false;
  }

  dispose() {
    this.#disposed = true;
    this.#lifetime += 1;
    this.#sessionGeneration += 1;
    this.#signalGeneration += 1;
    this.#eventRefreshPending = false;
    this.close();
    this.#cancelRetry();
    this.#stopClock();
    this.#watchedPullRequest = null;
    this.#pullRequestDetails.clear();
    this.#stopSignalPolls();
    this.#stopAppFollow();
  }

  async send(text: string) {
    const name = this.selectedName;
    if (name === null || this.sending) {
      return;
    }
    const { attached } = this.#draftOf(name).take();
    await this.#submit({ session: name, text, attached });
  }

  async sendNow(text: string) {
    const name = this.selectedName;
    if (name === null || !this.online || !this.turnRunning || !this.waiting.sendsNow) {
      await this.send(text);
      return;
    }
    if (this.sending) {
      return;
    }
    const { attached } = this.#draftOf(name).take();
    await this.#deliver({ session: name, text, attached }, sendNowCall(name, text, attached));
  }

  get waitingLines(): WaitingLine[] {
    const name = this.selectedName;
    return name === null
      ? []
      : waitingLines(this.waiting.messages, queuedTexts(this.pending, name));
  }

  async editWaiting({ id, text, editable }: WaitingLine) {
    const name = this.selectedName;
    if (name === null || id === null || text === null || !editable || !this.online) {
      return;
    }
    this.#clearSendNotice(name);
    if (await this.waiting.drop(id)) {
      this.pending = settleQueued(this.pending, name, text);
      this.#draftOf(name).giveBack({ text, attached: [] });
    }
  }

  async sendWaitingNow({ id }: WaitingLine) {
    const name = this.selectedName;
    if (name === null || id === null || !this.online) {
      return;
    }
    this.#clearSendNotice(name);
    await this.waiting.sendNow(id);
  }

  async revokeGrant(subject: string) {
    const name = this.selectedName;
    if (name === null || !this.online) {
      return;
    }
    this.#clearSendNotice(name);
    await this.grants.revoke(subject);
  }

  isInterrupting(name: string): boolean {
    return this.#interrupting.has(name);
  }

  async interrupt(target: string | null = this.selectedName) {
    const name = target;
    if (name === null || !this.online || this.isInterrupting(name)) {
      return;
    }
    this.#interrupting = toggleName(this.#interrupting, name);
    this.#clearSendNotice(name);
    try {
      const outcome = await reply(sessionInterrupt, { name }, this.#language);
      this.#applied(name, outcome, "interrupt");
    } finally {
      this.#interrupting = toggleName(this.#interrupting, name);
    }
  }

  async setAccount(name: string, profile: string) {
    if (!this.online) {
      return;
    }
    if (this.#applied(name, await reply(sessionSetAccount, { name, profile }, this.#language))) {
      await this.refresh();
    }
  }

  async follow(name: string, row: GatewayRow, mode: FollowMode) {
    if (!this.online) {
      return;
    }
    if (this.#applied(name, await sendCall(followCall(name, row, mode), this.#language))) {
      await this.refresh();
    }
  }

  #applied(name: string, outcome: CommandOutcome, about?: RefusedAction): boolean {
    const notice = { session: name, ...(about === undefined ? {} : { about }) };
    if (!outcome.ok) {
      this.#notify({ ...notice, kind: "failed", failure: outcome.failure });
      return false;
    }
    if (outcome.reply.kind === "refused") {
      this.#notify({ ...notice, kind: "refused", reason: outcome.reply.reason });
      return false;
    }
    return true;
  }

  toggleFollowedThread(name: string) {
    this.followedThreads = toggleName(this.followedThreads, name);
    writeNames(nameSetStorage(), followedStorageKey, this.followedThreads);
  }

  async loadSessionMode(name: string) {
    if (!this.online) {
      return;
    }
    const reading = await read(sessionGetModeVerb, { name }, this.#language);
    if (reading.ok) {
      this.sessionModes = { ...this.sessionModes, [name]: reading.value };
    }
  }

  async setSessionMode(name: string, mode: SessionMode) {
    if (!this.online) {
      return;
    }
    this.#applied(name, await reply(sessionSetMode, { name, mode }, this.#language));
    await this.loadSessionMode(name);
  }

  async raiseCostCap() {
    const session = this.selected;
    if (
      session === null ||
      session.usage === null ||
      session.usage.costCap <= 0 ||
      !this.online ||
      this.raising
    ) {
      return;
    }
    const lifetime = this.#lifetime;
    const cap = raisedCostCap(session.usage.costCap);
    const daemonResumes = this.waiting.messages.length > 0;
    this.raising = true;
    this.#clearSendNotice(session.name);
    try {
      const outcome = await reply(
        sessionSetBudget,
        { name: session.name, "cost-cap": cap },
        this.#language,
      );
      if (!this.#applied(session.name, outcome, "raiseCap") || this.#outlived(lifetime)) {
        return;
      }
      this.#switchedEngines = withoutKey(this.#switchedEngines, session.name);
      await this.refresh();
      await this.#resumeStopped(session.name, daemonResumes);
    } finally {
      this.raising = false;
    }
  }

  async #resumeStopped(name: string, daemonResumes: boolean) {
    const draft = this.#draftOf(name);
    if (draft.text.trim() !== "") {
      await this.#submit({ session: name, ...draft.take() });
      return;
    }
    const raised = this.sessions.find((session) => session.name === name);
    if (daemonResumes || raised === undefined || isCapPause(raised) || !this.online) {
      return;
    }
    const text = translator(this.#language)("cap.resumeMessage");
    await this.#submit({ session: name, text, attached: [] });
  }

  get spareEngine(): string | null {
    const session = this.selected;
    return session === null || !this.waiting.switchesEngine
      ? null
      : spareEngineOf(this.usageLimits, session.agent);
  }

  switchedEngineOf(name: string): string | null {
    return this.#switchedEngines[name] ?? null;
  }

  async resumeOnSpareEngine() {
    const session = this.selected;
    const vendor = this.spareEngine;
    if (session === null || vendor === null || !this.online || this.switching) {
      return;
    }
    const { name } = session;
    const lifetime = this.#lifetime;
    this.switching = true;
    this.#clearSendNotice(name);
    try {
      const outcome = await sendCall(switchAndResumeCall(name, vendor), this.#language);
      if (!this.#applied(name, outcome, "switchEngine") || this.#outlived(lifetime)) {
        return;
      }
      this.#switchedEngines = { ...this.#switchedEngines, [name]: vendor };
      await this.refresh();
    } finally {
      this.switching = false;
    }
  }

  async stopHere() {
    const session = this.selected;
    if (session === null || !this.online || this.stopping) {
      return;
    }
    const lifetime = this.#lifetime;
    this.stopping = true;
    this.#clearSendNotice(session.name);
    try {
      const outcome = await reply(sessionArchive, { name: session.name }, this.#language);
      if (!this.#applied(session.name, outcome, "stopHere") || this.#outlived(lifetime)) {
        return;
      }
      await this.refresh();
    } finally {
      this.stopping = false;
    }
  }

  async createSession(
    draft: SessionDraft,
    attached: readonly StagedFile[] = [],
  ): Promise<CreateOutcome> {
    if (draft.project.trim() === "") {
      return { kind: "refused", reason: translator(this.#language)("newSession.projectRequired") };
    }
    const prompt = draft.prompt.trim();
    if (prompt === "") {
      return { kind: "refused", reason: translator(this.#language)("newSession.promptRequired") };
    }
    const name = sessionNameFor(
      prompt,
      this.sessions.map((session) => session.name),
    );
    const creation = sessionCreation(name, draft);
    if (creation.kind === "refused") {
      return { kind: "refused", reason: translator(this.#language)(creation.reason) };
    }
    const lifetime = this.#lifetime;
    const outcome = await sendCall(creation.call, this.#language);
    if (!outcome.ok) {
      return { kind: "failed", failure: outcome.failure };
    }
    if (outcome.reply.kind === "refused") {
      return { kind: "refused", reason: outcome.reply.reason };
    }
    if (this.#outlived(lifetime)) {
      await this.#deliver({ session: name, text: prompt, attached });
      return { kind: "created", name };
    }
    await this.refresh();
    this.select(name);
    await this.#deliver({ session: name, text: prompt, attached });
    return { kind: "created", name };
  }

  heldFor(name: string): readonly HeldMessage[] {
    return this.held.filter((message) => message.session === name);
  }

  unhold(message: HeldMessage) {
    if (!this.held.includes(message)) {
      return;
    }
    this.held = this.held.filter((kept) => kept !== message);
    this.#draftOf(message.session).giveBack(message);
  }

  channelDraft(parent: string, thread = ""): ChannelDraft {
    return keptDraft(this.#channelDrafts, `${parent}\n${thread}`, () => new ChannelDraft());
  }

  async sendToChannel(
    draft: ChannelDraft,
    text: string,
    recipients: readonly string[],
  ): Promise<Undelivered> {
    if (draft.sending) {
      return noRefusal;
    }
    const { attached } = draft.take();
    const messages = recipients.map((session) => ({ session, text, attached }));
    const refusals = await this.#deliverEach(draft, messages);
    if (refusals.length < messages.length) {
      draft.report(refusals);
      return noRefusal;
    }
    for (const message of messages) {
      this.#sentCopies.forget(message);
    }
    draft.giveBack({ text, attached });
    return refusals;
  }

  async resend(draft: ChannelDraft, undelivered: Undelivered) {
    if (draft.sending) {
      return;
    }
    const refusals = await this.#deliverEach(
      draft,
      undelivered.map(({ message }) => message),
    );
    draft.settle(undelivered);
    draft.report(refusals);
  }

  giveUp(draft: ChannelDraft, undelivered: Undelivered) {
    draft.settle(undelivered);
    for (const { message } of undelivered) {
      this.#sentCopies.release(message);
    }
  }

  async #deliverEach(draft: ChannelDraft, messages: readonly HeldMessage[]): Promise<Undelivered> {
    const refusals: ChannelRefusal[] = [];
    draft.sending = true;
    for (const message of messages) {
      this.#sentCopies.expect(message);
    }
    for (const message of messages) {
      const { session, text, attached } = message;
      const failure = await sendToAgent(session, text, this.#language, attached);
      if (failure === null) {
        this.#sentCopies.accept(message);
      } else {
        this.#sentCopies.refuse(message);
        refusals.push({ message, failure });
      }
    }
    draft.sending = false;
    return refusals;
  }

  #draftOf(name: string | null): Draft {
    return name === null ? this.#unaddressed : keptDraft(this.#drafts, name, () => new Draft());
  }

  async #submit(message: HeldMessage) {
    const { session, text } = message;
    if (!this.online || this.heldFor(session).length > 0) {
      this.held = [...this.held, message];
      return;
    }
    if (session === this.selectedName && this.followFailure !== null) {
      this.#relaunchSessionFollow(session);
    }
    const waits = isTurnRunning(this.transcript);
    if (waits) {
      this.pending = [...this.pending, { session, text }];
    }
    const delivered = await this.#deliver(message);
    if (!delivered && waits) {
      this.pending = settleQueued(this.pending, session, text);
    }
  }

  #notify(notice: SendNotice) {
    this.sendNotices = { ...this.sendNotices, [notice.session]: notice };
  }

  #clearSendNotice(name: string) {
    const { [name]: _cleared, ...rest } = this.sendNotices;
    this.sendNotices = rest;
  }

  async #deliver(message: HeldMessage, call?: DaemonCall): Promise<boolean> {
    const delivered = await this.#transmit(message, call);
    if (!delivered) {
      this.#draftOf(message.session).giveBack(message);
    }
    return delivered;
  }

  async #deliverHeld() {
    if (this.#deliveringHeld) {
      return;
    }
    this.#deliveringHeld = true;
    try {
      for (let next = this.held[0]; next !== undefined && this.online; next = this.held[0]) {
        const message = next;
        this.held = this.held.filter((kept) => kept !== message);
        if (!(await this.#transmit(message))) {
          this.#giveBackHeld(message);
          await this.refresh();
        }
      }
    } finally {
      this.#deliveringHeld = false;
    }
  }

  #giveBackHeld(refused: HeldMessage) {
    const { session } = refused;
    const unsent = [refused, ...this.heldFor(session)];
    this.held = this.held.filter((kept) => kept.session !== session);
    for (const message of unsent.reverse()) {
      this.#draftOf(session).giveBack(message);
    }
  }

  async #transmit(
    message: HeldMessage,
    call: DaemonCall = sendMessageCall(message),
  ): Promise<boolean> {
    const { session } = message;
    this.#delivering = [...this.#delivering, message];
    this.#clearSendNotice(session);
    this.#sentCopies.expect(message);
    const outcome = await sendCall(call, this.#language);
    this.#delivering = this.#delivering.filter((delivery) => delivery !== message);
    if (this.#applied(session, outcome)) {
      this.#sentCopies.accept(message);
      return true;
    }
    this.#sentCopies.forget(message);
    return false;
  }

  async #refreshSignals() {
    const generation = ++this.#signalGeneration;
    const language = this.#language;
    const timed = async (call: VerbCall) => {
      const sentAt = Date.now();
      const outcome = await sendCall(call, language);
      return { reply: outcome, sentAt, receivedAt: Date.now() };
    };
    const now = Date.now();
    const projectCall = isDue(this.#projectsFetchedAt, projectListMilliseconds, now)
      ? reply(projectListVerb, {}, language)
      : null;
    const personFetch = isDue(this.#personFetchedAt, personMilliseconds, now)
      ? read(whoamiVerb, {}, language)
      : null;
    const noticesFetch = this.#pastStale ? reply(noticeListVerb, {}, language) : null;
    const identitiesFetch = isDue(this.#identitiesFetchedAt, identitiesMilliseconds, now)
      ? loadAccountIdentities(language)
      : null;
    if (isDue(this.#quietFetchedAt, quietMilliseconds, now)) {
      this.#quietFetchedAt = now;
      void this.quiet.refresh(language);
    }
    const grantedFetch = isDue(this.#grantedFetchedAt, grantedMilliseconds, now)
      ? sendCall(grantedCall(), language)
      : null;
    const [
      health,
      overview,
      approvals,
      granted,
      infos,
      usageCall,
      hosts,
      schedules,
      projectResult,
      person,
      identities,
      notices,
    ] = await Promise.all([
      this.health.refresh(language),
      reply(sessionOverviewVerb, {}, language),
      reply(approveListVerb, {}, language),
      grantedFetch,
      reply(sessionInfoVerb, {}, language),
      timed(callOf(dailySpendVerb, { range: "24h" })),
      reply(hostRowsVerb, {}, language),
      reply(scheduleListVerb, {}, language),
      projectCall,
      personFetch,
      identitiesFetch,
      noticesFetch,
    ]);
    const usage = usageCall.reply;
    if (generation !== this.#signalGeneration) {
      return;
    }
    if (notices !== null) {
      this.#applyPastNotices(pastAnnouncementsOf(notices));
    }
    this.#settle("hosts", readSignal(hosts, parseHostRows, "hosts"), (list) => {
      this.hostRows = list;
    });
    if (health.ok) {
      this.version = health.value.daemon.version;
    }
    this.#settle("overview", readSignal(overview, parseOverview, "overview"), (overviews) => {
      this.overviews = overviews;
      this.#retitle();
    });
    this.#settle("approvals", readSignal(approvals, parseApprovals, "approvals"), (list) => {
      this.approvalDetails = withoutVanished(this.approvalDetails, this.approvals, list);
      this.approvals = list;
      this.approvalsReadAt = Date.now();
      this.#announceApprovals();
    });
    if (granted !== null) {
      this.grantedToday = grantedTodayOf(granted);
      this.#grantedFetchedAt = Date.now();
    }
    this.#settle("sessionInfo", readSignal(infos, parseSessionInfo, "sessionInfo"), (infoMap) => {
      this.sessionInfos = infoMap;
      this.#retitle();
    });
    this.#settle("usage", readSignal(usage, parseDailySpend, "usage"), (spend) => {
      this.dailySpend = spend;
    });
    this.#settle("schedules", readSignal(schedules, parseSchedules, "schedules"), (list) => {
      this.schedules = list;
    });
    if (person?.ok) {
      this.person = person.value;
      this.#personFetchedAt = Date.now();
    }
    if (identities !== null) {
      this.#accountIdentities = identities;
      this.#identitiesFetchedAt = Date.now();
    }
    if (projectResult !== null) {
      this.#settle("projects", readSignal(projectResult, parseProjectList, "projects"), (list) => {
        this.projects = list;
        this.projectsReadAt = Date.now();
        this.#projectsFetchedAt = Date.now();
      });
    }
    const usageLimits = readSignal(usage, parseUsageLimits, "usage");
    if (usageLimits.ok) {
      this.#accountLimits = usageLimits.value;
    }
    const usageInstant = readSignal(usage, parseUsageInstant, "usage");
    if (usageInstant.ok) {
      this.daemonClock.measure({
        sentAt: usageCall.sentAt,
        receivedAt: usageCall.receivedAt,
        daemonAt: usageInstant.value,
        probe: "shallow",
      });
    }
  }

  #announceApprovals() {
    const items = approvalNotifications(this.approvals, this.approvalsReadAt);
    this.#announce(items, this.#notificationsSeeded);
    this.#notificationsSeeded = true;
  }

  #startAppFollow() {
    if (
      !this.online ||
      this.#disposed ||
      this.#appFollow !== null ||
      this.#appFollowRetry !== null ||
      this.appFollowRefused
    ) {
      return;
    }
    const openedAt = Date.now();
    const follow = followEvents(null, (line) => {
      if (this.#appFollow === follow) {
        this.#receiveAll(line);
      }
    });
    this.#appFollow = follow;
    this.#appFollowSteady = setTimeout(() => {
      this.#appFollowSteady = null;
      this.#recoverAppFollow();
    }, followSteadyMilliseconds);
    void follow.ended.then((end) => {
      if (this.#appFollow !== follow) {
        return;
      }
      const held = Date.now() - openedAt >= followSteadyMilliseconds;
      this.#detachAppFollow();
      if (end.kind === "failed") {
        if (held) {
          this.#recoverAppFollow();
        }
        if (retriesAutomatically(end.code)) {
          this.#failAppFollow();
        } else {
          this.#refuseAppFollow();
        }
      }
    });
  }

  async networkBack() {
    if (this.connection.state === "offline") {
      await this.reconnect();
      return;
    }
    this.resumeAppFollow();
  }

  resumeAppFollow() {
    if (!this.online || this.#disposed) {
      return;
    }
    this.#cancelAppFollowRetry();
    this.#startAppFollow();
  }

  #detachAppFollow(): EventFollow | null {
    const follow = this.#appFollow;
    this.#appFollow = null;
    this.#pastStale = true;
    if (this.#appFollowSteady !== null) {
      clearTimeout(this.#appFollowSteady);
      this.#appFollowSteady = null;
    }
    return follow;
  }

  #stopAppFollow() {
    this.#cancelAppFollowRetry();
    const follow = this.#detachAppFollow();
    if (follow) {
      void follow.stop();
    }
  }

  #interruptAppFollow() {
    const follow = this.#detachAppFollow();
    if (follow === null) {
      return;
    }
    void follow.stop();
    this.#failAppFollow();
  }

  #failAppFollow() {
    if (!this.online || this.#disposed) {
      return;
    }
    this.#cancelAppFollowRetry();
    const delay = followRetryDelay(this.#appFollowFailures, this.#random);
    this.#appFollowFailures += 1;
    if (this.#appFollowFailures >= followFailureThreshold) {
      this.appFollowLost = true;
    }
    this.#appFollowRetry = setTimeout(() => {
      this.#appFollowRetry = null;
      this.#startAppFollow();
    }, delay);
  }

  #refuseAppFollow() {
    this.#cancelAppFollowRetry();
    this.appFollowRefused = true;
    this.appFollowLost = true;
  }

  #recoverAppFollow() {
    this.#appFollowFailures = 0;
    this.appFollowLost = false;
  }

  #cancelAppFollowRetry() {
    if (this.#appFollowRetry !== null) {
      clearTimeout(this.#appFollowRetry);
      this.#appFollowRetry = null;
    }
  }

  #receiveAll(line: string) {
    const decoded = decodeEventLine(line);
    if (decoded.kind === "frame" && decoded.frame.t === "gap") {
      this.#interruptAppFollow();
      return;
    }
    if (decoded.kind === "frame") {
      this.#sentCopies.hear(decoded.frame);
    }
    if (!isAppFeedLine(line) || decoded.kind !== "frame") {
      return;
    }
    if (decoded.frame.session === "") {
      this.#receiveFleet(decoded.frame);
      return;
    }
    this.#announceLive(decoded.frame.session, decoded.frame);
  }

  #receiveFleet(frame: EventFrame) {
    const item = fleetNotificationOf(frame, frame.atMs ?? Date.now());
    if (item !== null) {
      this.#keepNotified(item);
    }
  }

  #announceLive(session: string, frame: EventFrame) {
    const item = sessionNotificationOf(frame, frame.atMs ?? Date.now());
    if (item !== null && !(item.kind === "turnFinished" && this.#inSight(session))) {
      this.#keepNotified(item);
    }
  }

  #inSight(session: string): boolean {
    return (
      this.turnsOnlyWhenAway &&
      this.windowFocused &&
      session === this.selectedName &&
      !this.followedThreads.has(session)
    );
  }

  #keepNotified(item: Notification) {
    if (this.#past.some((past) => sameAnnouncement(past, item))) {
      return;
    }
    this.#received = appendNotification(this.#received, item);
    this.#announce([item], isRecent(item.at, Date.now()));
  }

  #applyPastNotices(announcements: readonly PastAnnouncement[] | null) {
    if (announcements === null) {
      return;
    }
    const past = pastNotificationsOf(announcements).filter(
      (item) => !this.#received.some((received) => sameAnnouncement(received, item)),
    );
    this.#past = past;
    if (!this.#pastLoaded) {
      this.readKeys = markRead(
        this.readKeys,
        past.map(({ key }) => key),
      );
      this.#pastLoaded = true;
    }
    this.#pastStale = false;
  }

  #interrupts(item: Notification): boolean {
    const event = eventOf(item);
    if (event !== "approval" && this.quiet.settings?.active === true) {
      return false;
    }
    if (item.kind === "turnFinished" && this.followedThreads.has(item.session)) {
      return true;
    }
    const inSight = item.session !== null && this.#inSight(item.session);
    return !inSight && !this.mutedNotices.includes(event);
  }

  #announce(items: readonly Notification[], toastable: boolean) {
    const fresh = announcePending(this.#announced, items);
    const shown = toastable ? fresh.filter((item) => this.#interrupts(item)) : [];
    for (const item of shown) {
      this.toasts = enqueueToast(this.toasts, item, Date.now());
    }
    if (shown.some(isAudible)) {
      this.playSound();
    }
  }

  playSound() {
    void playNoticeSound(this.noticeSound);
  }

  sendTestNotice() {
    const now = Date.now();
    this.toasts = enqueueToast(this.toasts, testNotification(now), now);
    this.playSound();
  }

  #settle<T>(signal: SignalName, reading: SignalReading<T>, store: (value: T) => void) {
    if (reading.ok) {
      store(reading.value);
      this.#clearFault(signal);
      return;
    }
    this.#settledFaults = { ...this.#settledFaults, [signal]: reading.fault };
  }

  #clearFault(signal: SignalName) {
    if (this.#settledFaults[signal] === undefined) {
      return;
    }
    const remaining = { ...this.#settledFaults };
    delete remaining[signal];
    this.#settledFaults = remaining;
  }

  async #fetchPullRequest(name: string, lifetime: number): Promise<PullRequestView | null> {
    const show = await reply(pullRequestShowVerb, { name }, this.#language);
    if (this.#outlived(lifetime)) {
      return null;
    }
    const read = readingOutcome(show, parsePullRequestShow, "session pr show");
    if (!read.ok) {
      return { kind: "unavailable", reason: refusalReason(read, translator(this.#language)) };
    }
    if (!read.value.recorded) {
      return { kind: "unrecorded" };
    }
    return this.#fetchPullRequestDetails(name, read.value.pullRequest, lifetime);
  }

  async #fetchPullRequestDetails(
    name: string,
    pr: PullRequest,
    lifetime: number,
  ): Promise<PullRequestView | null> {
    const details = await this.#fetchPullRequestStatus(name, pr.number, lifetime);
    if (details === null) {
      return null;
    }
    const checks = await reply(checksVerb, { name }, this.#language);
    if (this.#outlived(lifetime)) {
      return null;
    }
    return {
      kind: "loaded",
      pr,
      details,
      checks: checksView(
        readingOutcome(checks, parseChecks, "session pr checks"),
        translator(this.#language),
      ),
    };
  }

  async #fetchPullRequestStatus(
    name: string,
    number: number,
    lifetime: number,
  ): Promise<DetailsView | null> {
    const known = this.#pullRequestDetails.get(name);
    if (known?.number === number) {
      return { kind: "loaded", details: known.details };
    }
    const status = await reply(pullRequestDetailsVerb, { name }, this.#language);
    if (this.#outlived(lifetime)) {
      return null;
    }
    const read = readingOutcome(status, parsePullRequestDetails, "session pr status");
    if (!read.ok) {
      return { kind: "unavailable", reason: refusalReason(read, translator(this.#language)) };
    }
    if (this.sessions.some((session) => session.name === name)) {
      this.#pullRequestDetails.set(name, { number, details: read.value });
    }
    return { kind: "loaded", details: read.value };
  }

  #titleOfName(name: string): string {
    return this.sessionInfos.get(name)?.title || this.overviews.get(name)?.title || "";
  }

  #retitle() {
    this.sessions = withTitles(this.sessions, (name) => this.#titleOfName(name));
  }

  async #loadSessions(): Promise<SessionFetch | null> {
    const generation = ++this.#sessionGeneration;
    const fetched = await this.#fetchSessions();
    return generation === this.#sessionGeneration ? fetched : null;
  }

  async #fetchSessions(): Promise<SessionFetch> {
    const result = await read(sessionListVerb, {}, this.#language);
    return result.ok ? { ok: true, listing: result.value } : { ok: false, failure: result.failure };
  }

  #apply(fetched: SessionFetch) {
    if (!fetched.ok) {
      this.#goOffline(fetched.failure);
      return;
    }
    this.#heardAt = Date.now();
    this.sessions = withTitles(fetched.listing.sessions, (name) => this.#titleOfName(name));
    this.sessionsSkipped = fetched.listing.skipped;
    this.#forgetVanishedPullRequests();
    const wasOnline = this.online;
    this.#goOnline();
    if (this.selectedName !== null && this.selected === null) {
      this.close();
    }
    if (this.sessionsSkipped === 0) {
      this.#forgetVanishedMessages();
    }
    if (!wasOnline) {
      this.#resume();
    }
  }

  #forgetVanishedMessages() {
    const listed = new Set(this.sessions.map((session) => session.name));
    for (const message of this.held.filter((kept) => !listed.has(kept.session))) {
      this.unhold(message);
    }
    for (const [name, draft] of [...this.#drafts]) {
      if (!listed.has(name)) {
        this.#drafts.delete(name);
        draft.discard();
      }
    }
    for (const [key, draft] of [...this.#channelDrafts]) {
      const isListed = key.split("\n").every((name) => name === "" || listed.has(name));
      if (!isListed && !draft.sending) {
        this.#channelDrafts.delete(key);
        draft.discard();
        for (const undelivered of draft.undelivered) {
          this.giveUp(draft, undelivered);
        }
      }
    }
    this.#sentCopies.keepSessions((name) => listed.has(name));
  }

  #forgetVanishedPullRequests() {
    for (const name of [...this.#pullRequestDetails.keys()]) {
      if (!this.sessions.some((session) => session.name === name)) {
        this.#pullRequestDetails.delete(name);
      }
    }
  }

  #goOnline() {
    this.#cancelRetry();
    this.#startClock();
    this.#startSignalPolls();
    this.connection = { state: "online" };
    this.everOnline = true;
    this.#startAppFollow();
  }

  #outage(): Outage | null {
    const current = this.connection;
    if (current.state === "offline") {
      const { state: _offline, ...outage } = current;
      return outage;
    }
    return current.state === "starting" ? current.outage : null;
  }

  #goOffline(failure: Failure) {
    const previous = this.#outage();
    const now = Date.now();
    const since = previous === null ? now : previous.since;
    const attempt = previous === null ? 0 : previous.attempt + 1;
    const automatic = retriesAutomatically(failure.code);
    const delay = retryDelay(attempt);
    this.connection = {
      state: "offline",
      failure,
      since,
      attempt,
      retryAt: automatic ? now + delay : now,
      retrying: false,
    };
    this.now = now;
    this.#cancelRetry();
    this.#stopSignalPolls();
    if (automatic) {
      this.#retryTimer = setTimeout(() => void this.reconnect(), delay);
    }
    this.#startClock();
    this.#stopAppFollow();
  }

  #resume() {
    const watched = this.#watchedPullRequest;
    if (watched !== null) {
      void this.loadPullRequest(watched);
    }
    const name = this.selectedName;
    if (name !== null && (this.#follow === null || this.followFailure !== null)) {
      this.#relaunchSessionFollow(name);
    }
    void this.#deliverHeld();
  }

  #relaunchSessionFollow(name: string) {
    this.followFailure = null;
    this.#followFrom(name, this.transcript.lastSeq);
  }

  #followFrom(name: string, since: number) {
    this.#stopFollow();
    const flow = { live: false };
    this.#flow = flow;
    this.daemonClock.reset();
    void this.grants.load(name);
    this.waiting.open(name);
    const follow = followEvents({ session: name, since }, (line) =>
      this.#receive(name, line, flow),
    );
    this.#follow = follow;
    void follow.ended.then((end) => {
      if (this.#follow !== follow || end.kind !== "failed") {
        return;
      }
      this.followFailure = { code: end.code, detail: end.detail };
      if (this.online) {
        void this.refresh();
      }
    });
  }

  #stopFollow() {
    const follow = this.#follow;
    this.#follow = null;
    this.#flow = null;
    if (follow) {
      void follow.stop();
    }
  }

  #outlived(lifetime: number): boolean {
    return lifetime !== this.#lifetime;
  }

  #cancelRetry() {
    if (this.#retryTimer !== null) {
      clearTimeout(this.#retryTimer);
      this.#retryTimer = null;
    }
  }

  #startClock() {
    if (this.#clock === null) {
      this.#clock = setInterval(() => {
        this.now = Date.now();
      }, 1000);
    }
  }

  #stopClock() {
    if (this.#clock !== null) {
      clearInterval(this.#clock);
      this.#clock = null;
    }
  }

  #startSignalPolls() {
    if (this.#signalPoll === null) {
      this.#signalPoll = setInterval(() => {
        if (this.#refreshesInFlight === 0) {
          void this.refresh();
        }
      }, signalPollMilliseconds);
    }
    if (this.#watchedPullRequest !== null) {
      this.#startPullRequestPoll();
    }
  }

  #startPullRequestPoll() {
    if (this.#pullRequestPoll === null && this.#watchedSessionHasPullRequest) {
      this.#pullRequestPoll = setInterval(() => {
        const name = this.#watchedPullRequest;
        if (name !== null && this.online) {
          void this.loadPullRequest(name);
        }
      }, pullRequestPollMilliseconds);
    }
  }

  #stopPullRequestPoll() {
    if (this.#pullRequestPoll !== null) {
      clearInterval(this.#pullRequestPoll);
      this.#pullRequestPoll = null;
    }
  }

  #stopSignalPolls() {
    if (this.#signalPoll !== null) {
      clearInterval(this.#signalPoll);
      this.#signalPoll = null;
    }
    this.#stopPullRequestPoll();
  }

  #receive(name: string, line: string, flow: { live: boolean }) {
    if (flow !== this.#flow) {
      return;
    }
    const decoded = decodeEventLine(line);
    const session = sessionOf(decoded);
    if (session !== null && session !== "" && session !== name) {
      return;
    }
    this.#noteDecoded(decoded);
    if (decoded.kind !== "frame") {
      return;
    }
    const frame = decoded.frame;
    if (frame.t === "approval") {
      this.approvalDetails = withApprovalDeadline(
        this.approvalDetails,
        frame.value,
        frame.deadline,
      );
    }
    if (frame.t === "approval_risk") {
      this.approvalDetails = withApprovalRisk(this.approvalDetails, frame.value, frame.risk);
    }
    const answered = frame.t === "approval_answered";
    if (answered) {
      this.approvalDetails = withoutApproval(this.approvalDetails, frame.value);
    }
    if (frame.t === "caught_up") {
      flow.live = true;
    }
    const observedAt = Date.now();
    this.#heardAt = observedAt;
    this.daemonClock.observe(observedAt, daemonInstantOf(frame), flow.live);
    if (!foldEvent(this.transcript, frame, this.daemonClock.at(observedAt))) {
      return;
    }
    if (frame.t === "human") {
      this.pending = settleQueued(this.pending, name, frame.text);
    }
    if (frame.t === "paused") {
      this.pending = [];
    }
    if (frame.t === "queue") {
      this.#hearQueue(name, frame);
    }
    if (answered && flow.live) {
      void this.grants.load(name);
    }
    if (frame.t === "approval" || answered) {
      this.#requestEventRefresh();
    }
    if (frame.t === "reply" && frame.done) {
      this.#requestEventRefresh();
    }
  }

  #hearQueue(name: string, frame: Extract<EventFrame, { t: "queue" }>) {
    if (frame.op === "dropped" || frame.op === "edited") {
      const line = this.waitingLines.find(({ id }) => id !== null && id === frame.value);
      if (line?.text) {
        this.pending = settleQueued(this.pending, name, line.text);
      }
    }
    this.waiting.hear(frame);
  }

  #noteDecoded(decoded: DecodedEvent) {
    if (decoded.kind === "unknown") {
      this.unknownEventTypes = withUnknownType(this.unknownEventTypes, decoded.t);
    }
    if (decoded.kind === "malformed") {
      this.malformedEvent = true;
    }
  }
}

function sendMessageCall({ session, text, attached }: HeldMessage): DaemonCall {
  return callOf(sessionSend, { name: session, text, attachments: attachmentsParam(attached) });
}

function refusalReason<T>(read: Reading<T>, translate: Translate): string | null {
  if (read.ok) {
    return null;
  }
  return read.failure.code === "command_refused" ? failureDetail(read.failure, translate) : null;
}

function checksView(read: Reading<PullRequestCheck[]>, translate: Translate): ChecksView {
  if (read.ok) {
    return { kind: "loaded", checks: read.value };
  }
  return { kind: "unavailable", reason: refusalReason(read, translate) };
}

function withUnknownType(types: string[], t: string): string[] {
  if (types.includes(t) || types.length >= unknownEventTypeLimit) {
    return types;
  }
  return [...types, t];
}
