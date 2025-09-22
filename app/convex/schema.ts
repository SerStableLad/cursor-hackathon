import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Centralized enums
export const ForecastType = v.union(
  v.literal("yearly"),
  v.literal("monthly"),
  v.literal("weekly")
);

export const LocationType = v.union(
  v.literal("bedroom"),
  v.literal("entrance"),
  v.literal("study"),
  v.literal("living"),
  v.literal("workstation")
);

// Use emoji characters as a constrained enum for elements
export const ElementEmoji = v.union(
  v.literal("🔥"),
  v.literal("🌊"),
  v.literal("🌬️"),
  v.literal("🌍"),
  v.literal("🪵")
);

export default defineSchema({
  // Users profile & preferences
  users: defineTable({
    clerkId: v.string(),
    timezone: v.optional(v.string()),
    preferences: v.optional(
      v.object({
        explainersDismissed: v.optional(v.record(v.string(), v.boolean())),
      })
    ),
  })
    .index("by_clerkId", ["clerkId"]),

  // Derived BaZi snapshot only (no raw PII)
  baziSnapshots: defineTable({
    userId: v.id("users"),
    pillars: v.any(),
    dayMaster: v.string(),
    elementScores: v.any(),
    imbalanceSummary: v.optional(v.string()),
    nameAnalysis: v.optional(v.any()),
    createdAt: v.optional(v.number()),
  }).index("by_user", ["userId"]),

  forecasts: defineTable({
    userId: v.id("users"),
    type: ForecastType,
    insights: v.any(),
    periodHash: v.optional(v.string()),
    createdAt: v.optional(v.number()),
  })
    .index("by_user_type", ["userId", "type"])
    .index("by_user", ["userId"]),

  fengshuiRecos: defineTable({
    userId: v.id("users"),
    locationType: LocationType,
    areasKey: v.optional(v.string()),
    recos: v.any(),
    createdAt: v.optional(v.number()),
  })
    .index("by_user_location", ["userId", "locationType"]) 
    .index("by_user_areasKey", ["userId", "areasKey"]) 
    .index("by_user", ["userId"]),

  overviews: defineTable({
    userId: v.id("users"),
    snapshotHash: v.string(),
    overview: v.any(),
    createdAt: v.optional(v.number()),
  })
    .index("by_user_snapshot", ["userId", "snapshotHash"])
    .index("by_user", ["userId"]),

  // Daily planning (normalized)
  dailyPlans: defineTable({
    userId: v.id("users"),
    taskDate: v.string(), // YYYY-MM-DD
    mantraOfTheDay: v.optional(v.string()),
    createdAt: v.optional(v.number()),
  }).index("by_user_date", ["userId", "taskDate"]),

  dailyTaskItems: defineTable({
    planId: v.id("dailyPlans"),
    userId: v.id("users"),
    taskDate: v.string(), // denormalized for quick queries
    text: v.string(),
    elementEmoji: ElementEmoji,
    minutes: v.number(),
    benefit: v.optional(v.string()),
    done: v.boolean(),
    skipped: v.boolean(),
    sortOrder: v.number(),
    createdAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  })
    .index("by_plan", ["planId"]) // for listing items of a plan
    .index("by_user_date", ["userId", "taskDate"]) // cross-plan sanity if needed
    .index("by_plan_order", ["planId", "sortOrder"]), // list in deterministic order

  logs: defineTable({
    userId: v.id("users"),
    date: v.string(), // YYYY-MM-DD
    dailyReflection: v.optional(v.string()),
    createdAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  }).index("by_user_date", ["userId", "date"]),
});
