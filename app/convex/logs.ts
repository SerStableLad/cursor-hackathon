import { v } from "convex/values";
import { mutation } from "./_generated/server";
import { requireUserId } from "./authHelpers";

export async function upsertImpl(ctx: any, args: { date: string; dailyReflection?: string }) {
  const clerkId = await requireUserId(ctx);
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q: any) => q.eq("clerkId", clerkId))
    .unique();
  if (!user) {
    const userId = await ctx.db.insert("users", { clerkId });
    const now = Date.now();
    // No existing doc, insert new
    return await ctx.db.insert("logs", {
      userId,
      date: args.date,
      dailyReflection: args.dailyReflection,
      createdAt: now,
      updatedAt: now,
    });
  }

  const existing = await ctx.db
    .query("logs")
    .withIndex("by_user_date", (q: any) => q.eq("userId", user._id).eq("date", args.date))
    .unique();
  const now = Date.now();
  if (existing) {
    await ctx.db.patch(existing._id, {
      dailyReflection: args.dailyReflection,
      updatedAt: now,
    });
    return existing._id;
  }
  return await ctx.db.insert("logs", {
    userId: user._id,
    date: args.date,
    dailyReflection: args.dailyReflection,
    createdAt: now,
    updatedAt: now,
  });
}

export const upsert = mutation({
  args: {
    date: v.string(), // YYYY-MM-DD
    dailyReflection: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await upsertImpl(ctx as any, args as any);
  },
});
