import { v } from "convex/values"
import {
  getOwnedApplication,
  mutation,
  now,
  query,
  requireCurrentUser,
  toResumeRecord,
  toVariantRecord,
} from "./lib"

async function buildApplicationListItems(ctx: any, userId: string) {
  const [applications, resumes] = await Promise.all([
    ctx.db
      .query("applications")
      .withIndex("by_user", (q: any) => q.eq("userId", userId))
      .collect(),
    ctx.db
      .query("resumes")
      .withIndex("by_user", (q: any) => q.eq("userId", userId))
      .collect(),
  ])
  const resumeNameById = new Map(
    resumes.map((resume: any) => [resume._id, resume.name])
  )

  return applications
    .sort((a: any, b: any) => b.updatedAt.localeCompare(a.updatedAt))
    .map((application: any) => ({
      id: application._id,
      companyName: application.companyName,
      roleTitle: application.roleTitle,
      resumeName:
        resumeNameById.get(application.resumeId) ??
        application.resumeSnapshotName,
      generationStatus: application.generationStatus,
      blockingIssues: application.blockingIssues,
      selectedVariantId: application.selectedVariantId,
      finalLetterMarkdown: application.finalLetterMarkdown,
      createdAt: application.createdAt,
      updatedAt: application.updatedAt,
    }))
}

export const list = query({
  args: {
    query: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireCurrentUser(ctx)
    const items = await buildApplicationListItems(ctx, user._id)
    const search = args.query?.trim().toLowerCase()

    if (!search) {
      return items
    }

    return items.filter((item: any) =>
      [item.companyName ?? "", item.roleTitle ?? "", item.resumeName]
        .join(" ")
        .toLowerCase()
        .includes(search)
    )
  },
})

export const getById = query({
  args: {
    applicationId: v.id("applications"),
  },
  handler: async (ctx, args) => {
    const { application } = await getOwnedApplication(ctx, args.applicationId)
    const [resume, variants] = await Promise.all([
      ctx.db.get(application.resumeId),
      ctx.db
        .query("coverLetterVariants")
        .withIndex("by_applicationId", (q) =>
          q.eq("applicationId", application._id)
        )
        .collect(),
    ])

    if (!resume || resume.userId !== application.userId) {
      throw new Error("Resume not found.")
    }

    return {
      id: application._id,
      companyName: application.companyName,
      roleTitle: application.roleTitle,
      jobDescription: application.jobDescription,
      jobDescriptionHash: application.jobDescriptionHash,
      generationStatus: application.generationStatus,
      blockingIssues: application.blockingIssues,
      selectedVariantId: application.selectedVariantId,
      finalLetterMarkdown: application.finalLetterMarkdown,
      resumeSnapshotName: application.resumeSnapshotName,
      resumeSnapshotText: application.resumeSnapshotText,
      createdAt: application.createdAt,
      updatedAt: application.updatedAt,
      resume: toResumeRecord(resume),
      variants: variants
        .sort((a, b) => a.variantIndex - b.variantIndex)
        .map(toVariantRecord),
    }
  },
})

export const createDraft = mutation({
  args: {
    resumeId: v.id("resumes"),
    companyName: v.union(v.null(), v.string()),
    roleTitle: v.union(v.null(), v.string()),
    jobDescription: v.string(),
    jobDescriptionHash: v.string(),
    blockingIssues: v.array(
      v.object({
        label: v.string(),
        reason: v.string(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const { user } = await requireCurrentUser(ctx)
    const resume = await ctx.db.get(args.resumeId)

    if (!resume || resume.userId !== user._id) {
      throw new Error("Resume not found.")
    }

    const timestamp = now()
    await ctx.db.patch(resume._id, {
      lastUsedAt: timestamp,
      updatedAt: timestamp,
    })

    const applicationId = await ctx.db.insert("applications", {
      userId: user._id,
      resumeId: resume._id,
      resumeSnapshotName: resume.name,
      resumeSnapshotText: resume.parsedText,
      companyName: args.companyName,
      roleTitle: args.roleTitle,
      jobDescription: args.jobDescription,
      jobDescriptionHash: args.jobDescriptionHash,
      generationStatus: args.blockingIssues.length > 0 ? "blocked" : "draft",
      blockingIssues: args.blockingIssues,
      selectedVariantId: null,
      finalLetterMarkdown: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    })

    return {
      applicationId,
      blockingIssues: args.blockingIssues,
    }
  },
})

export const persistGenerated = mutation({
  args: {
    applicationId: v.id("applications"),
    variants: v.array(
      v.object({
        title: v.string(),
        toneLabel: v.string(),
        summary: v.string(),
        contentMarkdown: v.string(),
        matchRationale: v.string(),
      })
    ),
    provider: v.string(),
    model: v.string(),
    promptVersion: v.string(),
    inputSummary: v.string(),
    rawResponse: v.union(v.null(), v.string()),
  },
  handler: async (ctx, args) => {
    const { user, application } = await getOwnedApplication(
      ctx,
      args.applicationId
    )
    const existingVariants = await ctx.db
      .query("coverLetterVariants")
      .withIndex("by_applicationId", (q) =>
        q.eq("applicationId", application._id)
      )
      .collect()

    await Promise.all(
      existingVariants.map((variant) => ctx.db.delete(variant._id))
    )

    const timestamp = now()

    await Promise.all(
      args.variants.map((variant, index) =>
        ctx.db.insert("coverLetterVariants", {
          userId: user._id,
          applicationId: application._id,
          variantIndex: index + 1,
          title: variant.title,
          toneLabel: variant.toneLabel,
          summary: variant.summary,
          contentMarkdown: variant.contentMarkdown,
          matchRationale: variant.matchRationale,
          createdAt: timestamp,
        })
      )
    )

    await ctx.db.insert("generationRuns", {
      userId: user._id,
      applicationId: application._id,
      provider: args.provider,
      model: args.model,
      promptVersion: args.promptVersion,
      inputSummary: args.inputSummary,
      rawResponse: args.rawResponse,
      createdAt: timestamp,
    })

    await ctx.db.patch(application._id, {
      generationStatus: "generated",
      blockingIssues: [],
      updatedAt: timestamp,
    })
  },
})

export const selectVariant = mutation({
  args: {
    applicationId: v.id("applications"),
    variantId: v.id("coverLetterVariants"),
  },
  handler: async (ctx, args) => {
    const { application } = await getOwnedApplication(ctx, args.applicationId)
    const variant = await ctx.db.get(args.variantId)

    if (!variant || variant.applicationId !== application._id) {
      throw new Error("Variant not found for this application.")
    }

    await ctx.db.patch(application._id, {
      selectedVariantId: variant._id,
      updatedAt: now(),
    })
  },
})

export const saveFinalLetter = mutation({
  args: {
    applicationId: v.id("applications"),
    finalLetterMarkdown: v.string(),
  },
  handler: async (ctx, args) => {
    const { application } = await getOwnedApplication(ctx, args.applicationId)

    await ctx.db.patch(application._id, {
      finalLetterMarkdown: args.finalLetterMarkdown,
      generationStatus: "finalized",
      updatedAt: now(),
    })
  },
})

export const deleteById = mutation({
  args: {
    applicationId: v.id("applications"),
  },
  handler: async (ctx, args) => {
    const { application } = await getOwnedApplication(ctx, args.applicationId)
    const [variants, runs] = await Promise.all([
      ctx.db
        .query("coverLetterVariants")
        .withIndex("by_applicationId", (q) =>
          q.eq("applicationId", application._id)
        )
        .collect(),
      ctx.db
        .query("generationRuns")
        .withIndex("by_applicationId", (q) =>
          q.eq("applicationId", application._id)
        )
        .collect(),
    ])

    await Promise.all([
      ...variants.map((variant) => ctx.db.delete(variant._id)),
      ...runs.map((run) => ctx.db.delete(run._id)),
    ])

    await ctx.db.delete(application._id)
  },
})

export const recent = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireCurrentUser(ctx)
    const items = await buildApplicationListItems(ctx, user._id)
    return items.slice(0, args.limit ?? 6)
  },
})
