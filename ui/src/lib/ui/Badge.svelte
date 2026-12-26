<script lang="ts">
interface Props {
  text: string;
  size?: 14 | 16 | 18 | 20 | 28;
  fontSize?: string | undefined;
}

let { text, size = 16, fontSize = undefined }: Props = $props();
</script>

<span class="badge" style:width="{size}px" style:height="{size}px" style:font-size={fontSize ?? `${Math.round(size * 0.5)}px`} aria-hidden="true">{text}</span>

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
</style>
