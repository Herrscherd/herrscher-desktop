const inputMethodKeyCode = 229;

export interface ComposedPress {
  isComposing: boolean;
  keyCode: number;
}

export function isComposed(press: ComposedPress): boolean {
  return press.isComposing || press.keyCode === inputMethodKeyCode;
}
