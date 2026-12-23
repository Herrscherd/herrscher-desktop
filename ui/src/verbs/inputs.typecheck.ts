import { act, read } from "./call";
import { family, flag, number, text } from "./declare";

const search = family("probe", { json: true }).read("search", {
  params: { name: text(true), limit: number(), raw: flag() },
});

const parse = () => null;

const create = family("probe").act("create", { params: { name: text(true) } });

void read(search, { name: "rin", limit: 2, raw: true }, "fr", parse);

// @ts-expect-error
read(search, { limit: 2 }, "fr", parse);

// @ts-expect-error
read(search, { name: "rin", ghost: "x" }, "fr", parse);

// @ts-expect-error
read(search, { name: "rin", limit: "2" }, "fr", parse);

// @ts-expect-error
read(search, { name: "rin", raw: "yes" }, "fr", parse);

// @ts-expect-error
act(create, {}, "fr");

void act(create, { name: "rin" }, "fr");
