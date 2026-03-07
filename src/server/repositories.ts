import { createHash } from "node:crypto"
import { and, asc, desc, eq, like, or } from "drizzle-orm"
import type {
  ApplicationDetail,
  ApplicationGenerationStatus,
  ApplicationListItem,
  CoverLetterVariant,
  MissingRequirement,
  ResumeProfile,
  ResumeRecord,
} from "@/lib/domain"
import { getDb } from "@/server/db"
import {
  applications,
  coverLetterVariants,
  generationRuns,
  resumes,
} from "@/server/db/schema"

function now() {
  return new Date().toISOString()
}

function readJson<T>(value: string, fallback: T) {
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

function toResumeRecord(row: typeof resumes.$inferSelect): ResumeRecord {
  return {
    id: row.id,
    name: row.name,
    originalFileName: row.originalFileName,
    mimeType: row.mimeType,
    sourceKind: row.sourceKind as ResumeRecord["sourceKind"],
    filePath: row.filePath,
    fileSizeBytes: row.fileSizeBytes,
    parsedText: row.parsedText,
    parseStatus: row.parseStatus as ResumeRecord["parseStatus"],
    parseWarnings: readJson<string[]>(row.parseWarnings, []),
    profile: readJson<ResumeProfile>(row.profileJson, {
      candidateName: null,
      topSkills: [],
      recentCompanies: [],
    }),
    lastUsedAt: row.lastUsedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function toApplicationListItem(row: {
  id: string
  companyName: string | null
  roleTitle: string | null
  generationStatus: string
  blockingIssues: string
  selectedVariantId: string | null
  finalLetterMarkdown: string | null
  createdAt: string
  updatedAt: string
  resumeName: string
}): ApplicationListItem {
  return {
    id: row.id,
    companyName: row.companyName,
    roleTitle: row.roleTitle,
    resumeName: row.resumeName,
    generationStatus: row.generationStatus as ApplicationGenerationStatus,
    blockingIssues: readJson<MissingRequirement[]>(row.blockingIssues, []),
    selectedVariantId: row.selectedVariantId,
    finalLetterMarkdown: row.finalLetterMarkdown,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function toVariant(
  row: typeof coverLetterVariants.$inferSelect
): CoverLetterVariant {
  return {
    id: row.id,
    variantIndex: row.variantIndex,
    title: row.title,
    toneLabel: row.toneLabel,
    summary: row.summary,
    contentMarkdown: row.contentMarkdown,
    matchRationale: row.matchRationale,
    createdAt: row.createdAt,
  }
}

export async function listResumes() {
  const db = getDb()
  const rows = await db.select().from(resumes).orderBy(desc(resumes.updatedAt))
  return rows.map(toResumeRecord)
}

export async function getResumeById(resumeId: string) {
  const db = getDb()
  const row = await db
    .select()
    .from(resumes)
    .where(eq(resumes.id, resumeId))
    .limit(1)
    .then((rows) => rows[0])

  return row ? toResumeRecord(row) : null
}

export async function createResumeRecord(input: {
  id: string
  name: string
  originalFileName: string
  mimeType: string
  sourceKind: string
  filePath: string
  fileSizeBytes: number
}) {
  const db = getDb()
  const timestamp = now()

  await db.insert(resumes).values({
    id: input.id,
    name: input.name,
    originalFileName: input.originalFileName,
    mimeType: input.mimeType,
    sourceKind: input.sourceKind,
    filePath: input.filePath,
    fileSizeBytes: input.fileSizeBytes,
    parsedText: "",
    parseStatus: "pending",
    parseWarnings: "[]",
    profileJson: "{}",
    lastUsedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  })
}

export async function updateResumeParsing(input: {
  resumeId: string
  parsedText: string
  parseStatus: ResumeRecord["parseStatus"]
  parseWarnings: string[]
  profile: ResumeProfile
}) {
  const db = getDb()

  await db
    .update(resumes)
    .set({
      parsedText: input.parsedText,
      parseStatus: input.parseStatus,
      parseWarnings: JSON.stringify(input.parseWarnings),
      profileJson: JSON.stringify(input.profile),
      updatedAt: now(),
    })
    .where(eq(resumes.id, input.resumeId))
}

export async function updateResumeText(input: {
  resumeId: string
  parsedText: string
  profile: ResumeProfile
}) {
  const db = getDb()

  await db
    .update(resumes)
    .set({
      parsedText: input.parsedText,
      parseStatus: "success",
      profileJson: JSON.stringify(input.profile),
      updatedAt: now(),
    })
    .where(eq(resumes.id, input.resumeId))
}

export async function markResumeUsed(resumeId: string) {
  const db = getDb()

  await db
    .update(resumes)
    .set({
      lastUsedAt: now(),
      updatedAt: now(),
    })
    .where(eq(resumes.id, resumeId))
}

export async function countApplicationsForResume(resumeId: string) {
  const db = getDb()
  const rows = await db
    .select({ id: applications.id })
    .from(applications)
    .where(eq(applications.resumeId, resumeId))

  return rows.length
}

export async function listApplications(query?: string) {
  const db = getDb()
  const search = query?.trim()

  const rows = await db
    .select({
      id: applications.id,
      companyName: applications.companyName,
      roleTitle: applications.roleTitle,
      generationStatus: applications.generationStatus,
      blockingIssues: applications.blockingIssues,
      selectedVariantId: applications.selectedVariantId,
      finalLetterMarkdown: applications.finalLetterMarkdown,
      createdAt: applications.createdAt,
      updatedAt: applications.updatedAt,
      resumeName: resumes.name,
    })
    .from(applications)
    .innerJoin(resumes, eq(applications.resumeId, resumes.id))
    .where(
      search
        ? or(
            like(applications.companyName, `%${search}%`),
            like(applications.roleTitle, `%${search}%`),
            like(resumes.name, `%${search}%`)
          )
        : undefined
    )
    .orderBy(desc(applications.updatedAt))

  return rows.map(toApplicationListItem)
}

export async function createApplicationRecord(input: {
  resume: ResumeRecord
  companyName: string | null
  roleTitle: string | null
  jobDescription: string
  blockingIssues: MissingRequirement[]
}) {
  const db = getDb()
  const timestamp = now()
  const applicationId = crypto.randomUUID()
  const status: ApplicationGenerationStatus =
    input.blockingIssues.length > 0 ? "blocked" : "draft"

  await db.insert(applications).values({
    id: applicationId,
    resumeId: input.resume.id,
    resumeSnapshotName: input.resume.name,
    resumeSnapshotText: input.resume.parsedText,
    companyName: input.companyName,
    roleTitle: input.roleTitle,
    jobDescription: input.jobDescription,
    jobDescriptionHash: createHash("sha256")
      .update(input.jobDescription)
      .digest("hex"),
    generationStatus: status,
    blockingIssues: JSON.stringify(input.blockingIssues),
    selectedVariantId: null,
    finalLetterMarkdown: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  })

  return applicationId
}

export async function getApplicationRecord(applicationId: string) {
  const db = getDb()

  return db
    .select()
    .from(applications)
    .where(eq(applications.id, applicationId))
    .limit(1)
    .then((rows) => rows[0] ?? null)
}

export async function getApplicationDetail(
  applicationId: string
): Promise<ApplicationDetail | null> {
  const db = getDb()
  const application = await db
    .select()
    .from(applications)
    .where(eq(applications.id, applicationId))
    .limit(1)
    .then((rows) => rows[0] ?? null)

  if (!application) {
    return null
  }

  const resume = await db
    .select()
    .from(resumes)
    .where(eq(resumes.id, application.resumeId))
    .limit(1)
    .then((rows) => rows[0] ?? null)

  if (!resume) {
    return null
  }

  const variants = await db
    .select()
    .from(coverLetterVariants)
    .where(eq(coverLetterVariants.applicationId, applicationId))
    .orderBy(asc(coverLetterVariants.variantIndex))

  return {
    id: application.id,
    companyName: application.companyName,
    roleTitle: application.roleTitle,
    jobDescription: application.jobDescription,
    jobDescriptionHash: application.jobDescriptionHash,
    generationStatus:
      application.generationStatus as ApplicationGenerationStatus,
    blockingIssues: readJson<MissingRequirement[]>(
      application.blockingIssues,
      []
    ),
    selectedVariantId: application.selectedVariantId,
    finalLetterMarkdown: application.finalLetterMarkdown,
    resumeSnapshotName: application.resumeSnapshotName,
    resumeSnapshotText: application.resumeSnapshotText,
    createdAt: application.createdAt,
    updatedAt: application.updatedAt,
    resume: toResumeRecord(resume),
    variants: variants.map(toVariant),
  }
}

export async function replaceApplicationVariants(input: {
  applicationId: string
  variants: CoverLetterVariant[]
}) {
  const db = getDb()
  const timestamp = now()

  await db
    .delete(coverLetterVariants)
    .where(eq(coverLetterVariants.applicationId, input.applicationId))

  await db.insert(coverLetterVariants).values(
    input.variants.map((variant, index) => ({
      id: crypto.randomUUID(),
      applicationId: input.applicationId,
      variantIndex: index + 1,
      title: variant.title,
      toneLabel: variant.toneLabel,
      summary: variant.summary,
      contentMarkdown: variant.contentMarkdown,
      matchRationale: variant.matchRationale,
      createdAt: timestamp,
    }))
  )
}

export async function insertGenerationRun(input: {
  applicationId: string
  provider: string
  model: string
  promptVersion: string
  inputSummary: string
  rawResponse: string | null
}) {
  const db = getDb()

  await db.insert(generationRuns).values({
    id: crypto.randomUUID(),
    applicationId: input.applicationId,
    provider: input.provider,
    model: input.model,
    promptVersion: input.promptVersion,
    inputSummary: input.inputSummary,
    rawResponse: input.rawResponse,
    createdAt: now(),
  })
}

export async function markApplicationGenerated(applicationId: string) {
  const db = getDb()

  await db
    .update(applications)
    .set({
      generationStatus: "generated",
      blockingIssues: "[]",
      updatedAt: now(),
    })
    .where(eq(applications.id, applicationId))
}

export async function persistGeneratedApplication(input: {
  applicationId: string
  variants: CoverLetterVariant[]
  provider: string
  model: string
  promptVersion: string
  inputSummary: string
  rawResponse: string | null
}) {
  const db = getDb()
  const variantsTimestamp = now()
  const runTimestamp = now()
  const applicationTimestamp = now()

  db.transaction((tx) => {
    tx
      .delete(coverLetterVariants)
      .where(eq(coverLetterVariants.applicationId, input.applicationId))
      .run()

    tx.insert(coverLetterVariants)
      .values(
        input.variants.map((variant, index) => ({
          id: crypto.randomUUID(),
          applicationId: input.applicationId,
          variantIndex: index + 1,
          title: variant.title,
          toneLabel: variant.toneLabel,
          summary: variant.summary,
          contentMarkdown: variant.contentMarkdown,
          matchRationale: variant.matchRationale,
          createdAt: variantsTimestamp,
        }))
      )
      .run()

    tx.insert(generationRuns)
      .values({
        id: crypto.randomUUID(),
        applicationId: input.applicationId,
        provider: input.provider,
        model: input.model,
        promptVersion: input.promptVersion,
        inputSummary: input.inputSummary,
        rawResponse: input.rawResponse,
        createdAt: runTimestamp,
      })
      .run()

    tx
      .update(applications)
      .set({
        generationStatus: "generated",
        blockingIssues: "[]",
        updatedAt: applicationTimestamp,
      })
      .where(eq(applications.id, input.applicationId))
      .run()
  })
}

export async function selectApplicationVariant(input: {
  applicationId: string
  variantId: string
}) {
  const db = getDb()

  await db
    .update(applications)
    .set({
      selectedVariantId: input.variantId,
      updatedAt: now(),
    })
    .where(eq(applications.id, input.applicationId))
}

export async function saveApplicationFinalLetter(input: {
  applicationId: string
  finalLetterMarkdown: string
}) {
  const db = getDb()

  await db
    .update(applications)
    .set({
      finalLetterMarkdown: input.finalLetterMarkdown,
      generationStatus: "finalized",
      updatedAt: now(),
    })
    .where(eq(applications.id, input.applicationId))
}

export async function getVariantById(input: {
  applicationId: string
  variantId: string
}) {
  const db = getDb()

  return db
    .select()
    .from(coverLetterVariants)
    .where(
      and(
        eq(coverLetterVariants.applicationId, input.applicationId),
        eq(coverLetterVariants.id, input.variantId)
      )
    )
    .limit(1)
    .then((rows) => rows[0] ?? null)
}

export async function deleteApplicationRecord(applicationId: string) {
  const db = getDb()

  db.transaction((tx) => {
    tx
      .delete(coverLetterVariants)
      .where(eq(coverLetterVariants.applicationId, applicationId))
      .run()

    tx
      .delete(generationRuns)
      .where(eq(generationRuns.applicationId, applicationId))
      .run()

    tx.delete(applications).where(eq(applications.id, applicationId)).run()
  })
}

export async function deleteResumeRecord(resumeId: string) {
  const db = getDb()

  await db.delete(resumes).where(eq(resumes.id, resumeId))
}
