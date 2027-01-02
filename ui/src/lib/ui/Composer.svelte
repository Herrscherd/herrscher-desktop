<script lang="ts">
import { type Snippet, tick, untrack } from "svelte";
import { isComposed } from "../../model/composition";
import ComposerMirror from "./ComposerMirror.svelte";
import type { ComposerCompletion } from "./composerCompletion";
import { composerKeyAction } from "./composerKeys";
import IconButton from "./IconButton.svelte";
import { ArrowUp, Paperclip, Square } from "./icons";
import { glyphBoxes, offsetNearest, wordAround } from "./mirrorHit";

interface Props {
  value: string;
  label: string;
  placeholder: string | Snippet;
  sendLabel: string;
  attachLabel: string;
  onattach: () => void;
  disabled?: boolean;
  busy?: boolean;
  running?: boolean;
  stopLabel?: string;
  onstop?: () => void;
  onsubmit: (text: string) => void;
  onsubmitnow?: (text: string) => void;
  onempty: () => void;
  toolbar?: Snippet;
  status?: Snippet;
  dictate?: Snippet | undefined;
  hint?: Snippet;
  completion?: ComposerCompletion | undefined;
  panel?: Snippet | undefined;
  initiallyFocused?: boolean;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  sendLabel,
  attachLabel,
  onattach,
  disabled = false,
  busy = false,
  running = false,
  stopLabel = "",
  onstop,
  onsubmit,
  onsubmitnow = onsubmit,
  onempty,
  toolbar,
  status,
  dictate = undefined,
  hint,
  completion = undefined,
  panel = undefined,
  initiallyFocused = false,
}: Props = $props();

const narrowestWithStatus = 500;
let width = $state(0);
const roomy = $derived(width === 0 || width >= narrowestWithStatus);
let field = $state<HTMLTextAreaElement | undefined>(undefined);
const blocked = $derived(disabled || busy);
const plainPlaceholder = $derived(typeof placeholder === "string" ? placeholder : undefined);
const mirrored = $derived(completion !== undefined && completion.marks.length > 0);
let selection = $state.raw({ start: 0, end: 0 });
let focused = $state(false);
let mirror = $state<HTMLDivElement | undefined>(undefined);
let dragged: number | null = null;
const mirroredSelection = $derived({
  ...selection,
  caret: focused && selection.start === selection.end ? selection.end : null,
});
const stoppable = $derived(running && onstop !== undefined);

function submit(deliver = onsubmit) {
  const text = value.trim();
  if (text === "") {
    field?.focus();
    onempty();
  } else if (!blocked) {
    deliver(text);
  }
}

export function write(text: string, caret: number) {
  value = text;
  void tick().then(() => {
    field?.focus();
    field?.setSelectionRange(caret, caret);
    readSelection();
  });
}

function readSelection() {
  if (field === undefined) {
    return;
  }
  const { selectionStart: start, selectionEnd: end } = field;
  if (start !== selection.start || end !== selection.end) {
    selection = { start, end };
    completion?.moved(end);
  }
  followScroll();
}

function oninput() {
  if (field !== undefined) {
    selection = { start: field.selectionStart, end: field.selectionEnd };
    completion?.written(field.selectionEnd);
  }
}

function followScroll() {
  if (field === undefined || mirror === undefined) {
    return;
  }
  const course = field.scrollHeight - field.clientHeight;
  const share = course > 0 ? field.scrollTop / course : 0;
  mirror.scrollTop = share * (mirror.scrollHeight - mirror.clientHeight);
}

function offsetUnder(event: PointerEvent): number {
  return mirror === undefined ? 0 : offsetNearest(glyphBoxes(mirror), event.clientX, event.clientY);
}

function select(from: number, to: number) {
  field?.setSelectionRange(Math.min(from, to), Math.max(from, to), to < from ? "backward" : "forward");
  readSelection();
}

function onpointerdown(event: PointerEvent) {
  if (mirrored && event.button === 0 && field !== undefined) {
    const offset = offsetUnder(event);
    dragged = event.shiftKey ? selection.start : offset;
    field.setPointerCapture(event.pointerId);
  }
}

function onmousedown(event: MouseEvent) {
  if (!mirrored || event.button !== 0 || dragged === null || mirror === undefined) {
    return;
  }
  event.preventDefault();
  field?.focus();
  const offset = offsetNearest(glyphBoxes(mirror), event.clientX, event.clientY);
  if (event.detail === 1) {
    select(dragged, offset);
    return;
  }
  dragged = null;
  const reached = event.detail === 2 ? wordAround(value, offset) : { start: 0, end: value.length };
  select(reached.start, reached.end);
}

function onpointermove(event: PointerEvent) {
  if (dragged !== null) {
    select(dragged, offsetUnder(event));
  }
}

function onpointerup() {
  dragged = null;
}

$effect(() => {
  if (initiallyFocused) {
    untrack(() => {
      write(value, value.length);
      completion?.written(value.length);
    });
  }
});

function onkeydown(event: KeyboardEvent) {
  if (completion?.open && !isComposed(event) && completion.keydown(event)) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  const action = composerKeyAction(event, stoppable);
  if (action === null) {
    return;
  }
  event.preventDefault();
  if (action === "stop") {
    onstop?.();
  } else {
    submit(action === "submitNow" ? onsubmitnow : onsubmit);
  }
}
</script>

<svelte:document onselectionchange={readSelection} />

<form
  class="composer"
  data-popover-lane
  class:disabled
  class:completing={completion?.open}
  bind:clientWidth={width}
  onsubmit={(event) => {
    event.preventDefault();
    submit();
  }}
>
  {@render panel?.()}
  <div class="entry">
    {#if typeof placeholder !== "string" && value === ""}
      <span class="lead" aria-hidden="true">{@render placeholder()}</span>
    {/if}
    {#if mirrored && completion !== undefined}
      <ComposerMirror text={value} marks={completion.marks} selection={mirroredSelection} bind:element={mirror} />
    {/if}
    <textarea
      class="field"
      class:mirrored
      rows="1"
      aria-label={label}
      placeholder={plainPlaceholder}
      {disabled}
      bind:value
      bind:this={field}
      aria-autocomplete={completion === undefined ? undefined : "list"}
      aria-controls={completion?.open ? completion.listId : undefined}
      aria-activedescendant={completion?.open ? completion.activeId : undefined}
      onfocus={() => (focused = true)}
      onblur={() => (focused = false)}
      onscroll={followScroll}
      {oninput}
      {onkeydown}
      {onmousedown}
      {onpointerdown}
      {onpointermove}
      {onpointerup}
      onlostpointercapture={onpointerup}
    ></textarea>
  </div>
  <div class="bar">
    <IconButton glyph={Paperclip} label={attachLabel} disabled={blocked} onclick={onattach} />
    {#if toolbar}
      {@render toolbar()}
    {/if}
    <span class="push"></span>
    {#if status && roomy}
      {@render status()}
    {/if}
    {@render dictate?.()}
    {#if stoppable}
      {#if hint && roomy}
        <span class="hint">{@render hint()}</span>
      {/if}
      <IconButton glyph={Square} label={stopLabel} variant="stop" onclick={() => onstop?.()} />
    {:else}
      <IconButton glyph={ArrowUp} label={sendLabel} variant="send" type="submit" disabled={blocked} />
    {/if}
  </div>
</form>

<style>
  .composer {
    position: relative;
    border-radius: 14px;
    background: var(--card);
    box-shadow:
      inset 0 0 0 1px var(--line2),
      var(--shadow);
    display: flex;
    flex-direction: column;
    transition: box-shadow var(--motion) ease-out;
  }

  .composer:not(.completing):has(.field:focus) {
    box-shadow: inset 0 0 0 1px var(--line3);
  }

  .disabled {
    opacity: 0.6;
  }

  .entry {
    position: relative;
    display: grid;
  }

  .lead {
    position: absolute;
    inset: 0;
    padding: var(--space-11) var(--space-14) var(--space-4);
    overflow: hidden;
    color: var(--di);
    font: var(--fs-13-5) / 1.45 var(--font);
    text-overflow: ellipsis;
    white-space: nowrap;
    pointer-events: none;
  }

  .field {
    resize: none;
    border: 0;
    outline: none;
    background: none;
    color: var(--fg);
    font: var(--fs-13-5) / 1.45 var(--font);
    padding: var(--space-11) var(--space-14) var(--space-4);
    max-height: 200px;
    field-sizing: content;
  }

  .field.mirrored {
    grid-area: 1 / 1;
    color: transparent;
    caret-color: transparent;
  }

  .field.mirrored::selection {
    background: transparent;
    color: transparent;
  }

  .field::placeholder {
    color: var(--di);
  }

  .bar {
    padding: var(--space-6) var(--space-8) var(--space-8);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .push {
    flex: 1 1 auto;
  }

  .hint {
    margin-right: var(--space-4);
    font-size: var(--fs-11);
    color: var(--di);
    white-space: nowrap;
  }
</style>
