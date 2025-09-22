import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUserId } from "./authHelpers";
import { normalizeDate, ELEMENT_EMOJIS } from "./utils";

export async function getOrCreatePlanImpl(ctx: any, args: { taskDate?: string; mantraOfTheDay?: string }) {
  const clerkId = await requireUserId(ctx);

  // Look up or create a user doc by Clerk id
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q: any) => q.eq("clerkId", clerkId))
    .unique();
  const taskDate = normalizeDate(args.taskDate ?? new Date());
  if (!user) {
    const userId = await ctx.db.insert("users", { clerkId });
    const existing = await ctx.db
      .query("dailyPlans")
      .withIndex("by_user_date", (q: any) => q.eq("userId", userId).eq("taskDate", taskDate))
      .unique();
    if (existing) return existing._id;
    return await ctx.db.insert("dailyPlans", {
      userId,
      taskDate,
      mantraOfTheDay: args.mantraOfTheDay,
      createdAt: Date.now(),
    });
  }

  const existing = await ctx.db
    .query("dailyPlans")
    .withIndex("by_user_date", (q: any) => q.eq("userId", user._id).eq("taskDate", taskDate))
    .unique();
  if (existing) return existing._id;
  return await ctx.db.insert("dailyPlans", {
    userId: user._id,
    taskDate,
    mantraOfTheDay: args.mantraOfTheDay,
    createdAt: Date.now(),
  });
}

export const getOrCreatePlan = mutation({
  args: {
    taskDate: v.optional(v.string()), // defaults to today (UTC)
    mantraOfTheDay: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await getOrCreatePlanImpl(ctx as any, args);
  },
});

export async function listTasksImpl(ctx: any, args: { planId: string }) {
  const clerkId = await requireUserId(ctx);
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q: any) => q.eq("clerkId", clerkId))
    .unique();
  if (!user) throw new Error("User profile missing");

  const plan = await ctx.db.get(args.planId);
  if (!plan || plan.userId !== user._id) throw new Error("Access denied");

  return await ctx.db
    .query("dailyTaskItems")
    .withIndex("by_plan_order", (q: any) => q.eq("planId", args.planId))
    .order("asc")
    .collect();
}

export const listTasks = query({
  args: { planId: v.id("dailyPlans") },
  handler: async (ctx, args) => {
    return await listTasksImpl(ctx as any, args);
  },
});

export async function seedTasksImpl(
  ctx: any,
  args: { planId: string; taskDate: string; tasks: { text: string; elementEmoji: string; minutes: number; benefit?: string }[] }
) {
  const clerkId = await requireUserId(ctx);
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q: any) => q.eq("clerkId", clerkId))
    .unique();
  if (!user) throw new Error("User profile missing");

  const plan = await ctx.db.get(args.planId);
  if (!plan || plan.userId !== user._id) throw new Error("Access denied");

  if (args.tasks.length < 3 || args.tasks.length > 5) {
    throw new Error("Seed requires 3–5 tasks");
  }
  const now = Date.now();
  const existing = await ctx.db
    .query("dailyTaskItems")
    .withIndex("by_plan", (q: any) => q.eq("planId", args.planId))
    .collect();
  let sort = existing.length;
  for (const t of args.tasks) {
    await ctx.db.insert("dailyTaskItems", {
      planId: args.planId,
      userId: user._id,
      taskDate: args.taskDate,
      text: t.text,
      elementEmoji: t.elementEmoji as any, // validated by schema
      minutes: t.minutes,
      benefit: t.benefit,
      done: false,
      skipped: false,
      sortOrder: sort++,
      createdAt: now,
    });
  }
}

export const seedTasks = mutation({
  args: {
    planId: v.id("dailyPlans"),
    taskDate: v.string(),
    tasks: v.array(
      v.object({
        text: v.string(),
        elementEmoji: v.union(...ELEMENT_EMOJIS.map((e) => v.literal(e))),
        minutes: v.number(),
        benefit: v.optional(v.string()),
      })
    ),
  },
  handler: async (ctx, args) => {
    await seedTasksImpl(ctx as any, args);
  },
});

export async function toggleTaskImpl(ctx: any, args: { itemId: string; field: "done" | "skipped" }) {
  const clerkId = await requireUserId(ctx);
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q: any) => q.eq("clerkId", clerkId))
    .unique();
  if (!user) throw new Error("User profile missing");

  const item = await ctx.db.get(args.itemId);
  if (!item) throw new Error("Task not found");
  if (item.userId !== user._id) throw new Error("Access denied");

  if (args.field === "done") {
    return await ctx.db.patch(args.itemId, {
      done: !item.done,
      skipped: item.skipped && !item.done ? false : item.skipped, // if toggling done on, clear skipped
      updatedAt: Date.now(),
    });
  } else {
    return await ctx.db.patch(args.itemId, {
      skipped: !item.skipped,
      done: item.done && !item.skipped ? false : item.done,
      updatedAt: Date.now(),
    });
  }
}

export const toggleTask = mutation({
  args: {
    itemId: v.id("dailyTaskItems"),
    field: v.union(v.literal("done"), v.literal("skipped")),
  },
  handler: async (ctx, args) => {
    return await toggleTaskImpl(ctx as any, args as any);
  },
});

export async function reorderTasksImpl(ctx: any, args: { planId: string; orderedItemIds: string[] }) {
  const clerkId = await requireUserId(ctx);
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q: any) => q.eq("clerkId", clerkId))
    .unique();
  if (!user) throw new Error("User profile missing");

  const plan = await ctx.db.get(args.planId);
  if (!plan || plan.userId !== user._id) throw new Error("Access denied");

  // Basic guard: ensure all items belong to the plan
  const docs = await Promise.all(args.orderedItemIds.map((id) => ctx.db.get(id)));
  for (const d of docs) {
    if (!d || d.planId !== args.planId) throw new Error("Mismatched item/plan");
  }
  // Batch stable ordering
  let i = 0;
  for (const id of args.orderedItemIds) {
    await ctx.db.patch(id, { sortOrder: i++, updatedAt: Date.now() });
  }
}

export const reorderTasks = mutation({
  args: {
    planId: v.id("dailyPlans"),
    orderedItemIds: v.array(v.id("dailyTaskItems")),
  },
  handler: async (ctx, args) => {
    await reorderTasksImpl(ctx as any, args as any);
  },
});
