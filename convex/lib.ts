import { mutationGeneric, queryGeneric } from "convex/server"

export const query = queryGeneric
export const mutation = mutationGeneric

export function now() {
  return new Date().toISOString()
}

export async function requireIdentity(ctx: any) {
  const identity = await ctx.auth.getUserIdentity()

  if (!identity) {
    throw new Error("Authentication required.")
  }

  return identity
}

export async function requireCurrentUser(ctx: any) {
  const identity = await requireIdentity(ctx)
  const user = await ctx.db
    .query("users")
    .withIndex("by_tokenIdentifier", (q: any) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier)
    )
    .unique()

  if (!user) {
    throw new Error("User profile not found. Refresh the page and try again.")
  }

  return { identity, user }
}

export async function getOwnedResume(ctx: any, resumeId: string) {
  const { user } = await requireCurrentUser(ctx)
  const resume = await ctx.db.get(resumeId)

  if (!resume || resume.userId !== user._id) {
    throw new Error("Resume not found.")
  }

  return { user, resume }
}

export async function getOwnedApplication(ctx: any, applicationId: string) {
  const { user } = await requireCurrentUser(ctx)
  const application = await ctx.db.get(applicationId)

  if (!application || application.userId !== user._id) {
    throw new Error("Application not found.")
  }

  return { user, application }
}

export function toResumeRecord(resume: any) {
  return {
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
  }
}

export function toVariantRecord(variant: any) {
  return {
    id: variant._id,
    variantIndex: variant.variantIndex,
    title: variant.title,
    toneLabel: variant.toneLabel,
    summary: variant.summary,
    contentMarkdown: variant.contentMarkdown,
    matchRationale: variant.matchRationale,
    createdAt: variant.createdAt,
  }
}
