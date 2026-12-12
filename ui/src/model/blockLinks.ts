import { resolveValue, type Scope } from "./blockRefs";
import { openableLink } from "./links";

export function linkTarget(href: string, scope: Scope): string | null {
  return openableLink(resolveValue(href, scope));
}
