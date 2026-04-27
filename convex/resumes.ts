import { v } from "convex/values"
import {
  getOwnedResume,
  mutation,
  now,
  query,
  requireCurrentUser,
  toResumeRecord,
} from "./lib"

const builderLink = v.object({
  id: v.string(),
  label: v.string(),
  url: v.string(),
})
const builderExperience = v.object({
  id: v.string(),
  company: v.string(),
  role: v.string(),
  location: v.string(),
  startDate: v.string(),
  endDate: v.string(),
  highlights: v.array(v.string()),
})
const builderEducation = v.object({
  id: v.string(),
  school: v.string(),
  degree: v.string(),
  location: v.string(),
  startDate: v.string(),
  endDate: v.string(),
  details: v.array(v.string()),
})
const builderProject = v.object({
  id: v.string(),
  name: v.string(),
  role: v.string(),
  url: v.string(),
  highlights: v.array(v.string()),
})
const builderDocument = v.object({
  basics: v.object({
    fullName: v.string(),
    headline: v.string(),
    email: v.string(),
    phone: v.string(),
    location: v.string(),
    links: v.array(builderLink),
  }),
  summary: v.string(),
  skills: v.array(v.string()),
  experience: v.array(builderExperience),
  education: v.array(builderEducation),
  projects: v.array(builderProject),
  metadata: v.object({
    title: v.string(),
    template: v.literal("editorial"),
  }),
})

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
    if (!resume.storageId) {
      throw new Error("Builder resumes do not have an uploaded source file.")
    }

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
      builderDocument: null,
      lastUsedAt: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
  },
})

export const createBuilder = mutation({
  args: {
    document: builderDocument,
    parsedText: v.string(),
    name: v.string(),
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
      originalFileName: `${args.name}.json`,
      mimeType: "application/json",
      sourceKind: "builder",
      storageId: null,
      fileSizeBytes: JSON.stringify(args.document).length,
      parsedText: args.parsedText,
      parseStatus: "success",
      parseWarnings: [],
      profile: args.profile,
      builderDocument: args.document,
      lastUsedAt: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
  },
})

export const updateBuilder = mutation({
  args: {
    resumeId: v.id("resumes"),
    document: builderDocument,
    parsedText: v.string(),
    name: v.string(),
    profile: v.object({
      candidateName: v.union(v.null(), v.string()),
      topSkills: v.array(v.string()),
      recentCompanies: v.array(v.string()),
    }),
  },
  handler: async (ctx, args) => {
    const { resume } = await getOwnedResume(ctx, args.resumeId)

    if (resume.sourceKind !== "builder") {
      throw new Error("Only builder resumes can be edited in the builder.")
    }

    await ctx.db.patch(resume._id, {
      name: args.name,
      originalFileName: `${args.name}.json`,
      fileSizeBytes: JSON.stringify(args.document).length,
      parsedText: args.parsedText,
      parseStatus: "success",
      parseWarnings: [],
      profile: args.profile,
      builderDocument: args.document,
      updatedAt: now(),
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

    if (resume.storageId) {
      await ctx.storage.delete(resume.storageId)
    }
    await ctx.db.delete(resume._id)
  },
})
