<script lang="ts">
interface Props {
  title: string;
  description: string;
}

let { title, description }: Props = $props();
</script>

<div class="head">
  <span class="mark" aria-hidden="true">
    <svg role="img" aria-label={title} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#d4d4d4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><line x1="4" x2="20" y1="9" y2="9" /><line x1="4" x2="20" y1="15" y2="15" /><line x1="10" x2="8" y1="3" y2="21" /><line x1="16" x2="14" y1="3" y2="21" /></svg>
  </span>
  <div class="title">{title}</div>
  <div class="desc">{description}</div>
</div>

<style>
  .head {
    padding: 18px 0 10px;
    border-bottom: 1px solid var(--line);
    margin-bottom: 6px;
  }

  .mark {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.06);
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .title {
    font-size: 20px;
    font-weight: 600;
    margin-top: 10px;
    color: var(--fg);
  }

  .desc {
    font-size: 13px;
    margin-top: 2px;
    color: var(--mu);
  }
</style>
