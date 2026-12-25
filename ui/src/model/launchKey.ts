import { type ComposedPress, isComposed } from "./composition";

export interface LaunchPress extends ComposedPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
}

export function isLaunchKey(press: LaunchPress): boolean {
  return press.key === "Enter" && (press.ctrlKey || press.metaKey) && !isComposed(press);
}
