import { Attachments } from "./attachments.svelte";
import { discardCopies, type StagedFile } from "./stagedCopies";

export interface Written {
  text: string;
  attached: readonly StagedFile[];
}

export class Draft {
  text = $state("");
  readonly attachments = new Attachments();

  take(): Written {
    const written = { text: this.text, attached: this.attachments.take() };
    this.text = "";
    return written;
  }

  giveBack({ text, attached }: Written) {
    this.text = this.text.trim() === "" ? text : `${text}\n${this.text}`;
    this.attachments.giveBack(attached);
  }

  discard() {
    void discardCopies(this.take().attached);
  }
}
