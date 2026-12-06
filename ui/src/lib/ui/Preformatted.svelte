<script lang="ts">
interface Props {
  text: string;
}

let { text }: Props = $props();
</script>

<pre class="pre">{text}</pre>

<style>
  .pre {
    margin: 0;
    max-height: 160px;
    overflow: auto;
    font-family: var(--mono);
    font-size: 11.5px;
    line-height: 1.5;
    color: var(--tx);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
