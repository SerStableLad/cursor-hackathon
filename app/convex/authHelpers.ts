import type { QueryCtx, MutationCtx, ActionCtx } from "./_generated/server";

export type AnyCtx = QueryCtx | MutationCtx | ActionCtx;

export async function requireUserId(ctx: AnyCtx): Promise<string> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Unauthorized");
  // Clerk provider maps to `subject` as the Clerk user id
  return identity.subject;
}

