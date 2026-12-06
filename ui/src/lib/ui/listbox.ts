export function initialActive(count: number, selected: number): number {
  if (count === 0) {
    return -1;
  }
  return selected >= 0 && selected < count ? selected : 0;
}

export function stepActive(count: number, active: number, step: 1 | -1): number {
  if (count === 0) {
    return -1;
  }
  if (active < 0 || active >= count) {
    return step === 1 ? 0 : count - 1;
  }
  return (active + step + count) % count;
}

export type ListboxKeyAction = 1 | -1 | "choose";

export function listboxKeyAction(key: string): ListboxKeyAction | null {
  if (key === "ArrowDown") {
    return 1;
  }
  if (key === "ArrowUp") {
    return -1;
  }
  if (key === "Enter") {
    return "choose";
  }
  return null;
}
