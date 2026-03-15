import { v } from "convex/values"
import {
  getOwnedResume,
  mutation,
  now,
  query,
  requireCurrentUser,
  toResumeRecord,
} from "./lib"

export const list = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireCurrentUser(ctx)
    const resumes = await ctx.db
      .query("resumes")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect()

    return resumes
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(toResumeRecord)
  },
})

export const getById = query({
  args: {
    resumeId: v.id("resumes"),
  },
  handler: async (ctx, args) => {
    const { resume } = await getOwnedResume(ctx, args.resumeId)
    return toResumeRecord(resume)
  },
})

export const getSource = query({
  args: {
    resumeId: v.id("resumes"),
  },
  handler: async (ctx, args) => {
    const { resume } = await getOwnedResume(ctx, args.resumeId)
    const downloadUrl = await ctx.storage.getUrl(resume.storageId)

    if (!downloadUrl) {
      throw new Error("The stored resume file could not be read.")
    }

    return {
      id: resume._id,
      originalFileName: resume.originalFileName,
      mimeType: resume.mimeType,
      downloadUrl,
    }
  },
})

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireCurrentUser(ctx)
    return ctx.storage.generateUploadUrl()
  },
})

export const createUploaded = mutation({
  args: {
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
      candidateName: v.union(v.null(), v.string()),
      topSkills: v.array(v.string()),
      recentCompanies: v.array(v.string()),
    }),
  },
  handler: async (ctx, args) => {
    const { user } = await requireCurrentUser(ctx)
    const timestamp = now()

    return ctx.db.insert("resumes", {
      userId: user._id,
      name: args.name,
      originalFileName: args.originalFileName,
      mimeType: args.mimeType,
      sourceKind: args.sourceKind,
      storageId: args.storageId,
      fileSizeBytes: args.fileSizeBytes,
      parsedText: args.parsedText,
      parseStatus: args.parseStatus,
      parseWarnings: args.parseWarnings,
      profile: args.profile,
      lastUsedAt: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
  },
})

export const updateParsing = mutation({
  args: {
    resumeId: v.id("resumes"),
    parsedText: v.string(),
    parseStatus: v.union(
      v.literal("pending"),
      v.literal("success"),
      v.literal("failed")
    ),
    parseWarnings: v.array(v.string()),
    profile: v.object({
      candidateName: v.union(v.null(), v.string()),
      topSkills: v.array(v.string()),
      recentCompanies: v.array(v.string()),
    }),
  },
  handler: async (ctx, args) => {
    const { resume } = await getOwnedResume(ctx, args.resumeId)

    await ctx.db.patch(resume._id, {
      parsedText: args.parsedText,
      parseStatus: args.parseStatus,
      parseWarnings: args.parseWarnings,
      profile: args.profile,
      updatedAt: now(),
    })
  },
})

export const updateText = mutation({
  args: {
    resumeId: v.id("resumes"),
    parsedText: v.string(),
    profile: v.object({
      candidateName: v.union(v.null(), v.string()),
      topSkills: v.array(v.string()),
      recentCompanies: v.array(v.string()),
    }),
  },
  handler: async (ctx, args) => {
    const { resume } = await getOwnedResume(ctx, args.resumeId)

    await ctx.db.patch(resume._id, {
      parsedText: args.parsedText,
      parseStatus: "success",
      profile: args.profile,
      updatedAt: now(),
    })
  },
})

export const deleteById = mutation({
  args: {
    resumeId: v.id("resumes"),
  },
  handler: async (ctx, args) => {
    const { resume } = await getOwnedResume(ctx, args.resumeId)
    const linkedApplications = await ctx.db
      .query("applications")
      .withIndex("by_resumeId", (q) => q.eq("resumeId", resume._id))
      .collect()

    if (linkedApplications.length > 0) {
      throw new Error(
        "This resume is used by saved applications and cannot be deleted until those applications are removed."
      )
    }

    await ctx.storage.delete(resume.storageId)
    await ctx.db.delete(resume._id)
  },
})
