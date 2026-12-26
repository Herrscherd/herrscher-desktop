import type { Failure } from "../daemon";
import type { Translate } from "../i18n";

export function failureLead(failure: Failure, translate: Translate): string {
  return translate(`failure.${failure.code}`);
}

export function failureDetail(failure: Failure, translate: Translate): string {
  return detailOrNoDetail(failure.code === "reply_unreadable" ? "" : failure.detail, translate);
}

export function failureText(failure: Failure, translate: Translate): string {
  return `${failureLead(failure, translate)} ${failureDetail(failure, translate)}`;
}

export function detailOrNoDetail(detail: string, translate: Translate): string {
  return detail === "" ? translate("daemon.noDetail") : detail;
}
