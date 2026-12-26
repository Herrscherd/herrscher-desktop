<script lang="ts">
interface Props {
  source: string;
  label: string;
}

let { source, label }: Props = $props();
</script>

<div class="frame">
  <img src={source} alt={label} />
</div>

<style>
  .frame {
    flex: 1 1 auto;
    min-height: 0;
    overflow: hidden;
  }

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: left top;
  }
</style>
