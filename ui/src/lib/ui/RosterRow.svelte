<script lang="ts">
import SpeakerAvatar from "./SpeakerAvatar.svelte";

interface Props {
  name: string;
  letter: string;
  fill: string;
  ink: string;
  mark?: string | null;
  tone?: "info" | "warn" | "sage" | "idle" | undefined;
  detail: string;
}

let { name, letter, fill, ink, mark = null, tone = undefined, detail }: Props = $props();
</script>

<div class="roster">
  <span class="avatar">
    <SpeakerAvatar {letter} {fill} {mark} size={28} />
    {#if tone !== undefined}
      <span class="dot" data-tone={tone} aria-hidden="true"></span>
    {/if}
  </span>
  <span class="text">
    <span class="name" style:color={ink}>{name}</span>
    <span class="detail" title={detail}>{detail}</span>
  </span>
</div>

<style>
  .roster {
    display: flex;
    align-items: center;
    flex: none;
    gap: var(--space-8);
    height: 40px;
    padding: 0 var(--space-8);
  }

  .avatar {
    position: relative;
    display: inline-flex;
    flex: none;
  }

  .dot {
    position: absolute;
    right: -1px;
    bottom: -1px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--idle);
    box-shadow: 0 0 0 2px var(--side);
  }

  .dot[data-tone="info"] {
    background: var(--info);
  }

  .dot[data-tone="warn"] {
    background: var(--warn);
  }

  .dot[data-tone="sage"] {
    background: var(--sage);
  }

  .text {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
    line-height: 1.25;
  }

  .name,
  .detail {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .name {
    font-size: var(--fs-12-5);
    font-weight: 500;
  }

  .detail {
    color: var(--di);
    font-size: var(--fs-11);
  }
</style>
