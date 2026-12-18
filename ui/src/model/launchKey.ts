export interface LaunchPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  isComposing: boolean;
}

export function isLaunchKey(press: LaunchPress): boolean {
  return press.key === "Enter" && (press.ctrlKey || press.metaKey) && !press.isComposing;
}
