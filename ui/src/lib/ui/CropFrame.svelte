<script lang="ts">
import type { FrameCircle } from "../../model/avatarFrame";

interface Props {
  image: string;
  crisp: boolean;
  turn: number;
  circle: FrameCircle | null;
  label: string;
  onmove: (x: number, y: number) => void;
}

let { image, crisp, turn, circle, label, onmove }: Props = $props();

const arrowMoves: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

let frame: HTMLDivElement | undefined = $state();

function moveByKey(event: KeyboardEvent) {
  const move = arrowMoves[event.key];
  if (move !== undefined) {
    event.preventDefault();
    onmove(...move);
  }
}

function moveByPointer(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
  if (frame !== undefined && event.currentTarget.hasPointerCapture(event.pointerId)) {
    onmove((event.movementX * 100) / frame.clientWidth, (event.movementY * 100) / frame.clientHeight);
  }
}
</script>

<div bind:this={frame} class="frame">
  <img class="picture" class:crisp src={image} alt="" style:rotate={`${turn}deg`} />
  {#if circle !== null}
    <button
      class="circle"
      type="button"
      aria-label={label}
      style:left={`${circle.left}px`}
      style:top={`${circle.top}px`}
      style:width={`${circle.side}px`}
      style:height={`${circle.side}px`}
      onkeydown={moveByKey}
      onpointerdown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
      onpointermove={moveByPointer}
    ></button>
  {/if}
</div>

<style>
  .frame {
    position: relative;
    width: var(--avatar-tile-size);
    height: var(--avatar-tile-size);
    flex: none;
    overflow: hidden;
    border-radius: 10px;
    background: var(--avatar-tile);
  }

  .picture {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .picture.crisp {
    image-rendering: pixelated;
  }

  .circle {
    position: absolute;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    box-shadow: 0 0 0 var(--avatar-tile-size) var(--crop-veil);
    outline: 1px dashed var(--crop-edge);
    outline-offset: -1px;
    cursor: move;
    touch-action: none;
  }

  .circle:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
</style>
