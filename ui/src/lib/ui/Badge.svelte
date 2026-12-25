<script lang="ts">
import type { ColorToken } from "./token";

interface Props {
  text: string;
  size?: 14 | 16 | 18 | 20 | 22 | 28;
  shape?: "square" | "round";
  fontSize?: string | undefined;
  fill?: ColorToken | undefined;
  ink?: ColorToken | undefined;
}

let { text, size = 16, shape = "square", fontSize = undefined, fill = undefined, ink = undefined }: Props = $props();
</script>

<span class="badge" data-shape={shape} style:width="{size}px" style:height="{size}px" style:font-size={fontSize ?? `${Math.round(size * 0.5)}px`} style:background={fill} style:color={ink} aria-hidden="true">{text}</span>

<style>
  .badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    border-radius: 4px;
    background: var(--tile);
    color: var(--title);
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .badge[data-shape="round"] {
    border-radius: 50%;
    background: var(--badge);
    color: var(--fg);
  }
</style>
