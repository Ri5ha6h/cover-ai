import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"

const nullableString = v.union(v.null(), v.string())

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    subject: v.string(),
    issuer: v.string(),
    email: nullableString,
    name: nullableString,
    givenName: nullableString,
    familyName: nullableString,
    pictureUrl: nullableString,
    emailVerified: v.boolean(),
    createdAt: v.string(),
    updatedAt: v.string(),
  }).index("by_tokenIdentifier", ["tokenIdentifier"]),

  resumes: defineTable({
    userId: v.id("users"),
    name: v.string(),
    originalFileName: v.string(),
    mimeType: v.string(),
    sourceKind: v.union(
      v.literal("text"),
      v.literal("pdf"),
      v.literal("image")
    ),
    storageId: v.id("_storage"),
    fileSizeBytes: v.number(),
    parsedText: v.string(),
    parseStatus: v.union(
      v.literal("pending"),
      v.literal("success"),
      v.literal("failed")
    ),
    parseWarnings: v.array(v.string()),
    profile: v.object({
      candidateName: nullableString,
      topSkills: v.array(v.string()),
      recentCompanies: v.array(v.string()),
    }),
    lastUsedAt: nullableString,
    createdAt: v.string(),
    updatedAt: v.string(),
  })
    .index("by_user", ["userId"])
    .index("by_user_updatedAt", ["userId", "updatedAt"]),

  applications: defineTable({
    userId: v.id("users"),
    resumeId: v.id("resumes"),
    resumeSnapshotName: v.string(),
    resumeSnapshotText: v.string(),
    companyName: nullableString,
    roleTitle: nullableString,
    jobDescription: v.string(),
    jobDescriptionHash: v.string(),
    generationStatus: v.union(
      v.literal("draft"),
      v.literal("blocked"),
      v.literal("generated"),
      v.literal("finalized")
    ),
    blockingIssues: v.array(
      v.object({
        label: v.string(),
        reason: v.string(),
      })
    ),
    selectedVariantId: v.union(v.null(), v.id("coverLetterVariants")),
    finalLetterMarkdown: nullableString,
    createdAt: v.string(),
    updatedAt: v.string(),
  })
    .index("by_user", ["userId"])
    .index("by_user_updatedAt", ["userId", "updatedAt"])
    .index("by_resumeId", ["resumeId"]),

  coverLetterVariants: defineTable({
    userId: v.id("users"),
    applicationId: v.id("applications"),
    variantIndex: v.number(),
    title: v.string(),
    toneLabel: v.string(),
    summary: v.string(),
    contentMarkdown: v.string(),
    matchRationale: v.string(),
    createdAt: v.string(),
  }).index("by_applicationId", ["applicationId", "variantIndex"]),

  generationRuns: defineTable({
    userId: v.id("users"),
    applicationId: v.id("applications"),
    provider: v.string(),
    model: v.string(),
    promptVersion: v.string(),
    inputSummary: v.string(),
    rawResponse: nullableString,
    createdAt: v.string(),
  }).index("by_applicationId", ["applicationId"]),
})
