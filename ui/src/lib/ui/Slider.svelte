<script lang="ts">
interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  valueText?: string | undefined;
  oninput: (value: number) => void;
}

let { label, value, min, max, step, valueText = undefined, oninput }: Props = $props();

const share = $derived(`${((value - min) / (max - min)) * 100}%`);
</script>

<span class="slider" style:--share={share}>
  <span class="filled"></span>
  <span class="knob"></span>
  <input
    type="range"
    aria-label={label}
    aria-valuetext={valueText}
    {min}
    {max}
    {step}
    {value}
    oninput={(event) => oninput(event.currentTarget.valueAsNumber)}
  />
</span>

<style>
  .slider {
    position: relative;
    flex: 1 1 auto;
    min-width: 0;
    height: 4px;
    border-radius: 2px;
    background: var(--line2);
  }

  .filled {
    position: absolute;
    inset: 0 auto 0 0;
    width: var(--share);
    border-radius: 2px;
    background: var(--fg);
  }

  .knob {
    position: absolute;
    top: 50%;
    left: var(--share);
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--on-pri);
    box-shadow: var(--knob-shadow);
    transform: translate(-50%, -50%);
  }

  .slider input {
    position: absolute;
    inset: calc(-1 * var(--space-10)) 0;
    width: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  .slider:has(input:focus-visible) .knob {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
</style>
