<script lang="ts"></script>

<style>
  .cursor {
    display: inline-block;
    width: 7px;
    height: var(--size-15);
    margin-left: var(--space-2);
    vertical-align: -2px;
    border-radius: 1px;
    background: var(--info);
    animation: blink 1s steps(2, start) infinite;
  }

  @keyframes blink {
    to {
      visibility: hidden;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .cursor {
      animation: none;
    }
  }
</style>

<span class="cursor" aria-hidden="true"></span>
