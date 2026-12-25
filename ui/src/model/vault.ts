import { family, verbatim } from "../verbs/declare";

export const vaultListVerb = family("vault").read("list", verbatim);
