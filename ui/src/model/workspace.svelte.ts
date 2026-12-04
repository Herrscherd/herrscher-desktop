import { type EventFollow, type Failure, followEvents, runCommand } from "../daemon";
import type { Language } from "../i18n";
import { emptyTranscript, foldEvent, parseEvent, type Transcript } from "./events";
import { parseSessionList, type Session } from "./sessions";

export type Connection =
  | { state: "checking" }
  | { state: "online" }
  | { state: "offline"; failure: Failure };

export type SendNotice = { kind: "refused"; reason: string } | { kind: "failed"; failure: Failure };

const unreadableList: Failure = { code: "reply_unreadable", detail: "session list" };

export class Workspace {
  connection = $state<Connection>({ state: "checking" });
  sessions = $state<Session[]>([]);
  selectedName = $state<string | null>(null);
  transcript = $state<Transcript>(emptyTranscript());
  followFailure = $state<Failure | null>(null);
  draft = $state("");
  sending = $state(false);
  sendNotice = $state<SendNotice | null>(null);

  readonly selected = $derived(
    this.sessions.find((session) => session.name === this.selectedName) ?? null,
  );

  #follow: EventFollow | null = null;
  readonly #language: Language;

  constructor(language: Language) {
    this.#language = language;
  }

  async refresh() {
    const outcome = await runCommand(["session", "list", "--json"], this.#language);
    if (!outcome.ok) {
      this.connection = { state: "offline", failure: outcome.failure };
      return;
    }
    const sessions = outcome.reply.kind === "done" ? parseSessionList(outcome.reply.text) : null;
    if (sessions === null) {
      this.connection = { state: "offline", failure: unreadableList };
      return;
    }
    this.sessions = sessions;
    this.connection = { state: "online" };
    if (this.selectedName !== null && this.selected === null) {
      this.close();
    }
  }

  async reconnect() {
    this.connection = { state: "checking" };
    await this.refresh();
  }

  select(name: string) {
    if (name === this.selectedName) {
      return;
    }
    this.close();
    this.selectedName = name;
    this.draft = "";
    this.sendNotice = null;
    const follow = followEvents({ session: name, since: 0 }, (line) => this.#receive(name, line));
    this.#follow = follow;
    void follow.ended.then((end) => {
      if (this.#follow === follow && end.kind === "failed") {
        this.followFailure = { code: end.code, detail: end.detail };
      }
    });
  }

  close() {
    const follow = this.#follow;
    this.#follow = null;
    if (follow) {
      void follow.stop();
    }
    this.selectedName = null;
    this.transcript = emptyTranscript();
    this.followFailure = null;
  }

  async send(text: string) {
    const name = this.selectedName;
    if (name === null || this.sending) {
      return;
    }
    this.sending = true;
    this.sendNotice = null;
    const outcome = await runCommand(
      ["session", "send", `--name=${name}`, `--text=${text}`],
      this.#language,
    );
    this.sending = false;
    if (!outcome.ok) {
      this.sendNotice = { kind: "failed", failure: outcome.failure };
      return;
    }
    if (outcome.reply.kind === "refused") {
      this.sendNotice = { kind: "refused", reason: outcome.reply.reason };
      return;
    }
    this.draft = "";
  }

  #receive(name: string, line: string) {
    const event = parseEvent(line);
    if (
      event === null ||
      name !== this.selectedName ||
      (event.session !== "" && event.session !== name)
    ) {
      return;
    }
    foldEvent(this.transcript, event);
    if (event.type === "reply" && event.done) {
      void this.refresh();
    }
  }
}
