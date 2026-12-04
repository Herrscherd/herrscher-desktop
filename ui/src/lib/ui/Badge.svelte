<script lang="ts">
interface Props {
  text: string;
  size?: 16 | 20 | 28;
  shape?: "square" | "round";
}

let { text, size = 16, shape = "square" }: Props = $props();
</script>

<span class="badge" data-shape={shape} style:width="{size}px" style:height="{size}px" style:font-size="{Math.round(size * 0.5)}px" aria-hidden="true">{text}</span>

<style>
  .badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.08);
    color: var(--mu);
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .badge[data-shape="round"] {
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.12);
    color: var(--fg);
  }
</style>
