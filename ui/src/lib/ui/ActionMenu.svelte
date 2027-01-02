<script module lang="ts">
import type { IconGlyph } from "./icons";

export interface MenuAction {
  label: string;
  glyph?: IconGlyph;
  keys?: string[];
  disabled?: boolean;
  blocked?: string | undefined;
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
import Text from "./Text.svelte";

interface Props {
  label: string;
  actions: MenuAction[];
  size?: "sm" | "md";
  glyphSize?: 14 | 15 | undefined;
  width?: number;
  open?: boolean;
  refusal?: string | null;
  fixed?: boolean;
}

let {
  label,
  actions,
  size = "md",
  glyphSize = undefined,
  width = 200,
  open = $bindable(false),
  refusal = null,
  fixed = false,
}: Props = $props();

function select(action: MenuAction) {
  open = false;
  action.onselect();
}
</script>

<Popover {open} {label} {width} {fixed} onclose={() => { open = false; }}>
  {#snippet trigger()}
    <IconButton glyph={Ellipsis} {label} {size} {glyphSize} expanded={open} onclick={() => { open = !open; }} />
  {/snippet}
  {#each actions as action (action.label)}
    <Button variant="ghostText" size="row" icon={action.glyph} iconSize={14} disabled={action.disabled ?? false} blocked={action.blocked} onclick={() => select(action)}>
      {action.label}
      {#if action.keys !== undefined}
        <Spacer />
        {#each action.keys as key (key)}
          <Kbd>{key}</Kbd>
        {/each}
      {/if}
    </Button>
  {/each}
  {#if refusal !== null}
    <Text as="p" role="alert" size="xs" tone="err" wrap="anywhere" paddingCss="var(--space-4) var(--space-8)">{refusal}</Text>
  {/if}
</Popover>
