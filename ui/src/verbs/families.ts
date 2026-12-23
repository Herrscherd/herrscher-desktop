import { family, text } from "./declare";

export const sessions = family("session", { json: true });

export const session = sessions.with({ params: { name: text(true) } });

export const sessionPr = session.with({ segment: "pr" });

export const commands = family("commands", { json: true });
