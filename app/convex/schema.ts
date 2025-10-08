import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  FENG_SHUI_AREAS,
  FENG_SHUI_DIRECTIONS,
  FENG_SHUI_ELEMENTS,
} from "../src/lib/fengshui/constants";

// Centralized enums
export const ForecastType = v.union(
  v.literal("daily"),
  v.literal("yearly"),
  v.literal("monthly"),
  v.literal("weekly")
);

export const FengShuiAreaId = v.union(...FENG_SHUI_AREAS.map((area) => v.literal(area)));

export const CompassDirection = v.union(...FENG_SHUI_DIRECTIONS.map((direction) => v.literal(direction)));

// Use emoji characters as a constrained enum for elements
export const ElementEmoji = v.union(...FENG_SHUI_ELEMENTS.map((emoji) => v.literal(emoji)));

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
    snapshot: v.optional(v.any()),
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

  fengshuiAreas: defineTable({
    userId: v.id("users"),
    area: FengShuiAreaId,
    direction: CompassDirection,
    label: v.optional(v.string()),
    areasKey: v.optional(v.string()),
    updatedAt: v.optional(v.number()),
  })
    .index("by_user_area", ["userId", "area"]) 
    .index("by_user", ["userId"]),

  fengshuiRecommendations: defineTable({
    userId: v.id("users"),
    areaId: v.id("fengshuiAreas"),
    action: v.string(),
    explainer: v.string(),
    element: v.optional(ElementEmoji),
    priority: v.number(),
    createdAt: v.optional(v.number()),
    areasKey: v.optional(v.string()),
  })
    .index("by_area_priority", ["areaId", "priority"]) 
    .index("by_area", ["areaId"]) 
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
