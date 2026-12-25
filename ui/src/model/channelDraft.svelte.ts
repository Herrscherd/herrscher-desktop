import type { Failure } from "../daemon";
import { Draft } from "./draft.svelte";
import type { HeldMessage } from "./queue";

export interface ChannelRefusal {
  message: HeldMessage;
  failure: Failure;
}

export type Undelivered = readonly ChannelRefusal[];

export class ChannelDraft extends Draft {
  sending = $state(false);
  undelivered = $state.raw<readonly Undelivered[]>([]);

  report(refusals: Undelivered) {
    if (refusals.length > 0) {
      this.undelivered = [...this.undelivered, refusals];
    }
  }

  settle(refusals: Undelivered) {
    this.undelivered = this.undelivered.filter((reported) => reported !== refusals);
  }
}
