import { family } from "../verbs/declare";
import { decodeJson, isRow, text } from "./wire";

export const roles = ["owner", "operator", "member", "viewer"] as const;
export type Role = (typeof roles)[number];

export interface RoleGrant {
  principal: string;
  role: string;
  label: string;
}

export function parseRoleGrants(json: string): RoleGrant[] | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  return Object.entries(decoded).map(([principal, grant]) => ({
    principal,
    role: isRow(grant) ? text(grant, "role") : "",
    label: isRow(grant) ? text(grant, "label") : "",
  }));
}

export const roleListVerb = family("role").read("list", parseRoleGrants, { json: true });
