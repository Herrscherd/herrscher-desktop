<script module lang="ts">
import type { IconGlyph } from "./icons";

export interface MenuAction {
  label: string;
  glyph?: IconGlyph;
  keys?: string[];
  disabled?: boolean;
  onselect: () => void;
}
</script>

<script lang="ts">
import Button from "./Button.svelte";
import IconButton from "./IconButton.svelte";
import { Ellipsis } from "./icons";
import Kbd from "./Kbd.svelte";
import Popover from "./Popover.svelte";
import Spacer from "./Spacer.svelte";

interface Props {
  label: string;
  actions: MenuAction[];
  size?: "sm" | "md";
  width?: number;
  glyphSize?: 14 | undefined;
}

let { label, actions, size = "md", width = 200, glyphSize = undefined }: Props = $props();

let open = $state(false);

function select(action: MenuAction) {
  open = false;
  action.onselect();
}
</script>

<Popover {open} {label} {width} onclose={() => { open = false; }}>
  {#snippet trigger()}
    <IconButton glyph={Ellipsis} {label} {size} {glyphSize} expanded={open} onclick={() => { open = !open; }} />
  {/snippet}
  {#each actions as action (action.label)}
    <Button variant="ghostText" size="row" icon={action.glyph} iconSize={14} disabled={action.disabled ?? false} onclick={() => select(action)}>
      {action.label}
      {#if action.keys !== undefined}
        <Spacer />
        {#each action.keys as key (key)}
          <Kbd>{key}</Kbd>
        {/each}
      {/if}
    </Button>
  {/each}
</Popover>
