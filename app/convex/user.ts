import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUserId } from "./authHelpers";

export async function setExplainerDismissedImpl(ctx: any, args: { key: string }) {
  const clerkId = await requireUserId(ctx);
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q: any) => q.eq("clerkId", clerkId))
    .unique();
  if (!user) {
    const userId = await ctx.db.insert("users", {
      clerkId,
      preferences: { explainersDismissed: { [args.key]: true } },
    });
    return userId;
  }
  const prefs = user.preferences ?? {};
  const explainersDismissed = { ...(prefs.explainersDismissed ?? {}), [args.key]: true };
  await ctx.db.patch(user._id, {
    preferences: { ...prefs, explainersDismissed },
  });
  return user._id;
}

export const setExplainerDismissed = mutation({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    return await setExplainerDismissedImpl(ctx as any, args as any);
  },
});

export const getPreferences = query({
  args: {},
  handler: async (ctx) => {
    const clerkId = await requireUserId(ctx as any);
    const user = await (ctx as any).db
      .query("users")
      .withIndex("by_clerkId", (q: any) => q.eq("clerkId", clerkId))
      .unique();
    if (!user) return { explainersDismissed: {} };
    const prefs = user.preferences ?? {};
    return { explainersDismissed: prefs.explainersDismissed ?? {} } as { explainersDismissed: Record<string, boolean> };
  },
});
