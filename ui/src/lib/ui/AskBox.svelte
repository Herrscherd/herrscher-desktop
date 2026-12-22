<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";
import IconButton from "./IconButton.svelte";
import { ArrowUp } from "./icons";

interface Props extends Fidable {
  label: string;
  sendLabel: string;
  placeholder: string;
  value: string;
  busy?: boolean;
  tools: Snippet;
  onsend: () => void;
}

let {
  label,
  sendLabel,
  placeholder,
  value = $bindable(""),
  busy = false,
  tools,
  onsend,
  fid = undefined,
}: Props = $props();

function submit(event: SubmitEvent) {
  event.preventDefault();
  if (value.trim() !== "" && !busy) {
    onsend();
  }
}
</script>

<div class="wrap">
  <form class="box" data-fid={fid} onsubmit={submit}>
    <input type="text" aria-label={label} {placeholder} autocomplete="off" disabled={busy} bind:value />
    <div class="tools">
      {@render tools()}
      <span class="push"></span>
      <IconButton variant="send" glyph={ArrowUp} glyphSize={14} strokeWidth={2.25} label={sendLabel} type="submit" disabled={busy} />
    </div>
  </form>
</div>

<style>
  .wrap {
    padding: var(--space-10) var(--space-14) var(--space-14);
  }

  .box {
    margin: 0;
    border-radius: 12px;
    background: var(--card);
    box-shadow: inset 0 0 0 1px var(--line2);
  }

  .box:focus-within {
    box-shadow:
      inset 0 0 0 1px var(--line2),
      0 0 0 2px var(--focus);
  }

  input {
    display: block;
    width: 100%;
    height: 32px;
    padding: var(--space-9) var(--space-12) var(--space-5);
    border: 0;
    outline: none;
    background: none;
    font: inherit;
    font-size: var(--fs-12-5);
    color: var(--tx);
    text-overflow: ellipsis;
  }

  input::placeholder {
    color: var(--di);
  }

  .tools {
    padding: var(--space-4) var(--space-6) var(--space-6);
    display: flex;
    align-items: center;
  }

  .push {
    flex: 1 1 auto;
  }
</style>
