import type { CommandOutcome } from "../daemon";
import type { Language } from "../i18n";
import { list, sendCall } from "../verbs/call";
import {
  type ApprovalRecord,
  approveRulesVerb,
  parseApprovalRule,
  ruleRemovalCall,
  ruleTarget,
  scopeSessionRules,
} from "./approvals";

const sessionOrigin = "session";

export function grantedCommand(subject: string): string {
  const request = parseApprovalRule(`allow ${subject}`);
  return request === null || request.pattern === "" ? subject : request.pattern;
}

export class GrantRules {
  #session: string | null = null;
  #records = $state.raw<readonly ApprovalRecord[]>([]);
  revoking = $state<string | null>(null);
  readonly #language: Language;
  readonly #applied: (session: string, outcome: CommandOutcome) => boolean;

  constructor(language: Language, applied: (session: string, outcome: CommandOutcome) => boolean) {
    this.#language = language;
    this.#applied = applied;
  }

  async load(session: string) {
    this.#session = session;
    const listing = await list(approveRulesVerb, { session }, this.#language);
    if (this.#session === session && listing.ok) {
      this.#records = listing.items;
    }
  }

  clear() {
    this.#session = null;
    this.#records = [];
  }

  #ruleOf(subject: string): ApprovalRecord | undefined {
    return this.#records.find(
      ({ rule, origin }) =>
        origin === sessionOrigin && rule.decision === "allow" && ruleTarget(rule) === subject,
    );
  }

  isRevocable(subject: string): boolean {
    return this.#ruleOf(subject) !== undefined;
  }

  async revoke(subject: string) {
    const session = this.#session;
    const record = this.#ruleOf(subject);
    if (session === null || record === undefined || this.revoking !== null) {
      return;
    }
    this.revoking = subject;
    try {
      const [scoped] = scopeSessionRules(session, [record]);
      if (
        scoped !== undefined &&
        this.#applied(session, await sendCall(ruleRemovalCall(scoped), this.#language))
      ) {
        await this.load(session);
      }
    } finally {
      this.revoking = null;
    }
  }
}
