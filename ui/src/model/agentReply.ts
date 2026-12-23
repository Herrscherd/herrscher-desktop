import { argvOf } from "../verbs/argv";
import { family, text as textParam } from "../verbs/declare";

export const setReplyVerb = family("agent").act("set-reply", {
  params: { name: textParam(), rule: textParam() },
});

export function setReplyArgv(name: string, rule: string): string[] {
  return argvOf(setReplyVerb, { name, rule });
}
