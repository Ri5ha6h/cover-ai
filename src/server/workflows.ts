import type {
  GenerateCoverLettersResult,
  ParseResumeResult,
} from "@/lib/domain"
import {
  detectMissingRequirements,
  extractApplicationMetadata,
} from "@/server/job-analysis"
import {
  PROMPT_VERSION,
  generateCoverLettersWithOpenRouter,
  getOpenRouterModelId,
  summarizeGenerationInput,
} from "@/server/generation"
import {
  countApplicationsForResume,
  createApplicationRecord,
  createResumeRecord,
  deleteApplicationRecord,
  deleteResumeRecord,
  getApplicationDetail,
  getApplicationRecord,
  getResumeById,
  getVariantById,
  listApplications,
  listResumes,
  markResumeUsed,
  persistGeneratedApplication,
  saveApplicationFinalLetter,
  selectApplicationVariant,
  updateResumeParsing,
  updateResumeText,
} from "@/server/repositories"
import {
  detectResumeSourceKind,
  deriveResumeProfile,
  normalizeParsedText,
  parseResumeBuffer,
} from "@/server/resume-parser"
import {
  assertValidUpload,
  deleteStoredResume,
  readStoredResume,
  writeUploadedResumeFile,
} from "@/server/storage"

function trimExtension(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "")
}

export async function uploadResumeFile(file: File) {
  assertValidUpload(file)

  const resumeId = crypto.randomUUID()
  const upload = await writeUploadedResumeFile(resumeId, file)
  const mimeType = file.type || "application/octet-stream"
  const sourceKind = detectResumeSourceKind(file.name, mimeType)

  await createResumeRecord({
    id: resumeId,
    name: trimExtension(file.name),
    originalFileName: file.name,
    mimeType,
    sourceKind,
    filePath: upload.filePath,
    fileSizeBytes: upload.fileSizeBytes,
  })

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const parseResult = await parseResumeBuffer({
      buffer,
      fileName: file.name,
      mimeType,
    })

    await updateResumeParsing({
      resumeId,
      parsedText: parseResult.parsedText,
      parseStatus: "success",
      parseWarnings: parseResult.warnings,
      profile: parseResult.profile,
    })

    return {
      resumeId,
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Resume parsing failed."

    await updateResumeParsing({
      resumeId,
      parsedText: "",
      parseStatus: "failed",
      parseWarnings: [message],
      profile: {
        candidateName: null,
        topSkills: [],
        recentCompanies: [],
      },
    })

    throw error
  }
}

export async function reparseResumeById(
  resumeId: string
): Promise<ParseResumeResult> {
  const resume = await getResumeById(resumeId)

  if (!resume) {
    throw new Error("Resume not found.")
  }

  const buffer = await readStoredResume(resume.filePath)
  const parseResult = await parseResumeBuffer({
    buffer,
    fileName: resume.originalFileName,
    mimeType: resume.mimeType,
  })

  await updateResumeParsing({
    resumeId,
    parsedText: parseResult.parsedText,
    parseStatus: "success",
    parseWarnings: parseResult.warnings,
    profile: parseResult.profile,
  })

  return parseResult
}

export async function updateResumeTextById(
  resumeId: string,
  parsedText: string
) {
  const normalized = normalizeParsedText(parsedText)

  if (!normalized) {
    throw new Error("Resume text cannot be empty.")
  }

  await updateResumeText({
    resumeId,
    parsedText: normalized,
    profile: deriveResumeProfile(normalized),
  })
}

export async function deleteResumeById(resumeId: string) {
  const resume = await getResumeById(resumeId)

  if (!resume) {
    throw new Error("Resume not found.")
  }

  const applicationCount = await countApplicationsForResume(resumeId)
  if (applicationCount > 0) {
    throw new Error(
      "This resume is used by saved applications and cannot be deleted until those applications are removed."
    )
  }

  await deleteStoredResume(resume.filePath)
  await deleteResumeRecord(resumeId)
}

export async function createApplicationDraft(input: {
  resumeId: string
  jobDescription: string
}) {
  const resume = await getResumeById(input.resumeId)

  if (!resume) {
    throw new Error("Resume not found.")
  }

  if (!resume.parsedText.trim()) {
    throw new Error(
      "Resume text is empty. Re-parse or edit the resume before generating."
    )
  }

  const jobDescription = input.jobDescription.trim()
  if (!jobDescription) {
    throw new Error("Paste a job description before generating.")
  }

  const metadata = extractApplicationMetadata(jobDescription)
  const blockingIssues = detectMissingRequirements(
    resume.parsedText,
    jobDescription
  )
  const applicationId = await createApplicationRecord({
    resume,
    companyName: metadata.companyName,
    roleTitle: metadata.roleTitle,
    jobDescription,
    blockingIssues,
  })

  await markResumeUsed(resume.id)

  return {
    applicationId,
    blockingIssues,
  }
}

export async function generateApplicationVariants(
  applicationId: string
): Promise<GenerateCoverLettersResult> {
  const application = await getApplicationRecord(applicationId)

  if (!application) {
    throw new Error("Application not found.")
  }

  const blockingIssues = JSON.parse(
    application.blockingIssues
  ) as Array<unknown>
  if (blockingIssues.length > 0) {
    throw new Error(
      "Resolve the resume blockers before generating cover letters."
    )
  }

  const result = await generateCoverLettersWithOpenRouter({
    resumeText: application.resumeSnapshotText,
    jobDescription: application.jobDescription,
    companyName: application.companyName || undefined,
    roleTitle: application.roleTitle || undefined,
    variantCount: 5,
  })

  await persistGeneratedApplication({
    applicationId,
    variants: result.variants,
    provider: "openrouter",
    model: getOpenRouterModelId(),
    promptVersion: PROMPT_VERSION,
    inputSummary: summarizeGenerationInput({
      resumeText: application.resumeSnapshotText,
      jobDescription: application.jobDescription,
      companyName: application.companyName || undefined,
      roleTitle: application.roleTitle || undefined,
      variantCount: 5,
    }),
    rawResponse: JSON.stringify(result),
  })

  return result
}

export async function selectVariantForApplication(
  applicationId: string,
  variantId: string
) {
  const variant = await getVariantById({ applicationId, variantId })

  if (!variant) {
    throw new Error("Variant not found for this application.")
  }

  await selectApplicationVariant({ applicationId, variantId })
}

export async function saveFinalLetterForApplication(
  applicationId: string,
  finalLetterMarkdown: string
) {
  const normalized = finalLetterMarkdown.trim()

  if (!normalized) {
    throw new Error("Final cover letter cannot be empty.")
  }

  await saveApplicationFinalLetter({
    applicationId,
    finalLetterMarkdown: normalized,
  })
}

export async function deleteApplicationById(applicationId: string) {
  const application = await getApplicationRecord(applicationId)

  if (!application) {
    throw new Error("Application not found.")
  }

  await deleteApplicationRecord(applicationId)
}

export async function getWorkspaceSnapshot() {
  const [resumes, applications] = await Promise.all([
    listResumes(),
    listApplications(),
  ])

  return {
    resumes,
    applications: applications.slice(0, 6),
  }
}

export { getApplicationDetail, getResumeById, listApplications, listResumes }
