<script lang="ts">
interface Props {
  source: string;
  label: string;
  docked: boolean;
}

let { source, label, docked }: Props = $props();
</script>

<div class="frame" class:docked>
  <img src={source} alt={label} />
</div>

<style>
  .frame {
    flex: 1 1 auto;
    min-height: 0;
    overflow: hidden;
  }

  .frame.docked {
    flex: 0 1 var(--size-380);
  }

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: left top;
  }
</style>
