import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { FENG_SHUI_AREAS, FENG_SHUI_DIRECTIONS, FENG_SHUI_ELEMENTS } from "../src/lib/fengshui/constants";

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

  snapshots: defineTable({
    userId: v.id("users"),
    inputHash: v.string(),
    snapshotHash: v.string(),
    hashedBirth: v.object({
      surname: v.string(),
      givenName: v.string(),
      birthDate: v.string(),
      birthTime: v.optional(v.string()),
    }),
    baziData: v.any(),
    ziweiData: v.any(),
    provenance: v.optional(
      v.object({
        promptHash: v.optional(v.string()),
        llmVersion: v.optional(v.string()),
        generatedAt: v.optional(v.number()),
      }),
    ),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"])
    .index("by_user_inputHash", ["userId", "inputHash"])
    .index("by_user_snapshotHash", ["userId", "snapshotHash"]),

  characterCards: defineTable({
    userId: v.id("users"),
    snapshotHash: v.string(),
    area: v.string(),
    strengths: v.array(v.string()),
    weaknesses: v.array(v.string()),
    opportunities: v.array(v.string()),
    pitfalls: v.array(v.string()),
    source: v.optional(v.string()),
    provenance: v.optional(
      v.object({
        promptHash: v.optional(v.string()),
        llmVersion: v.optional(v.string()),
        generatedAt: v.optional(v.number()),
      }),
    ),
    createdAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"])
    .index("by_user_snapshot", ["userId", "snapshotHash"])
    .index("by_snapshot_area", ["snapshotHash", "area"]),

  forecasts: defineTable({
    userId: v.id("users"),
    weekStart: v.string(), // YYYY-MM-DD (UTC)
    weekEnd: v.string(), // YYYY-MM-DD (UTC)
    weekHash: v.string(),
    insights: v.any(),
    promptHash: v.optional(v.string()),
    llmVersion: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user_weekHash", ["userId", "weekHash"])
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

  dailyTasks: defineTable({
    userId: v.id("users"),
    taskDate: v.string(), // YYYY-MM-DD (UTC)
    weekStart: v.string(),
    weekEnd: v.string(),
    weekHash: v.string(),
    taskText: v.string(),
    source: v.string(),
    provenance: v.object({
      bazi: v.array(v.string()),
      ziwei: v.array(v.string()),
    }),
    snapshotHash: v.optional(v.string()),
    done: v.boolean(),
    sortOrder: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user_date", ["userId", "taskDate"])
    .index("by_user_weekHash", ["userId", "weekHash"]),

  relationships: defineTable({
    userId: v.id("users"),
    relatedUserId: v.optional(v.id("users")),
    name: v.string(),
    relationType: v.string(),
    birthdateHash: v.string(),
    pairHash: v.string(),
    contact: v.optional(
      v.object({
        email: v.optional(v.string()),
        phone: v.optional(v.string()),
        inviteOptIn: v.optional(v.boolean()),
        note: v.optional(v.string()),
      }),
    ),
    compatibilityNarrative: v.object({
      synergy: v.array(
        v.object({
          title: v.string(),
          insight: v.string(),
          action: v.string(),
        }),
      ),
      conflict: v.array(
        v.object({
          title: v.string(),
          insight: v.string(),
          action: v.string(),
        }),
      ),
      provenance: v.object({
        prompt: v.optional(v.string()),
        promptHash: v.optional(v.string()),
        llmVersion: v.optional(v.string()),
        generatedAt: v.optional(v.number()),
        cacheStatus: v.optional(v.union(v.literal("hit"), v.literal("miss"), v.literal("fallback"))),
      }),
    }),
    prompt: v.optional(v.string()),
    promptHash: v.optional(v.string()),
    llmVersion: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_pairHash", ["userId", "pairHash"])
    .index("by_pairHash", ["pairHash"]),

  relationshipInvites: defineTable({
    token: v.string(),
    status: v.union(v.literal("pending"), v.literal("accepted"), v.literal("revoked")),
    inviterId: v.id("users"),
    inviteeEmail: v.optional(v.string()),
    expiresAt: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_inviter", ["inviterId"]),

  logs: defineTable({
    userId: v.id("users"),
    date: v.string(), // YYYY-MM-DD
    dailyReflection: v.optional(v.string()),
    createdAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  }).index("by_user_date", ["userId", "date"]),
});
