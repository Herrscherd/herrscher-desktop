import { act, read } from "./call";
import { family, flag, number, text } from "./declare";

const search = family("probe", { json: true }).read("search", () => null, {
  params: { name: text(true), limit: number(), raw: flag() },
});

const create = family("probe").act("create", { params: { name: text(true) } });

read(search, { name: "rin", limit: 2, raw: true }, "fr");

// @ts-expect-error
read(search, { limit: 2 }, "fr");

// @ts-expect-error
read(search, { name: "rin", ghost: "x" }, "fr");

// @ts-expect-error
read(search, { name: "rin", limit: "2" }, "fr");

// @ts-expect-error
read(search, { name: "rin", raw: "yes" }, "fr");

// @ts-expect-error
act(create, {}, "fr");

void act(create, { name: "rin" }, "fr");

// @ts-expect-error
family("probe").act("shadow", { params: { operands: text() } });
