import { query } from "./lib"

export const get = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()

    if (!identity) {
      return {
        resumes: [],
        applications: [],
      }
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_tokenIdentifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique()

    if (!user) {
      return {
        resumes: [],
        applications: [],
      }
    }

    const [resumes, applications] = await Promise.all([
      ctx.db
        .query("resumes")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .collect(),
      ctx.db
        .query("applications")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .collect(),
    ])
    const resumeNameById = new Map(
      resumes.map((resume) => [resume._id, resume.name])
    )

    return {
      resumes: resumes
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((resume) => ({
          id: resume._id,
          name: resume.name,
          originalFileName: resume.originalFileName,
          mimeType: resume.mimeType,
          sourceKind: resume.sourceKind,
          storageId: resume.storageId,
          fileSizeBytes: resume.fileSizeBytes,
          parsedText: resume.parsedText,
          parseStatus: resume.parseStatus,
          parseWarnings: resume.parseWarnings,
          profile: resume.profile,
          builderDocument: resume.builderDocument ?? null,
          lastUsedAt: resume.lastUsedAt,
          createdAt: resume.createdAt,
          updatedAt: resume.updatedAt,
        })),
      applications: applications
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 6)
        .map((application) => ({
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
        })),
    }
  },
})
