import { createHash } from "node:crypto"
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
  detectResumeSourceKind,
  deriveResumeProfile,
  normalizeParsedText,
  parseResumeBuffer,
} from "@/server/resume-parser"
import { anyApi } from "convex/server"
import { createConvexClient, ensureCurrentUser } from "@/server/convex"
import {
  assertValidUpload,
  readStoredResume,
  uploadResumeToStorage,
} from "@/server/storage"

function trimExtension(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "")
}

export async function uploadResumeFile(_file: File) {
  throw new Error("Access token is required. Use uploadResumeFileWithAuth().")
}

export async function uploadResumeFileWithAuth(
  file: File,
  accessToken: string
) {
  assertValidUpload(file)
  const client = createConvexClient(accessToken)
  await ensureCurrentUser(client)
  const storageId = await uploadResumeToStorage({
    accessToken,
    file,
  })
  const mimeType = file.type || "application/octet-stream"
  const sourceKind = detectResumeSourceKind(file.name, mimeType)

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const parseResult = await parseResumeBuffer({
      buffer,
      fileName: file.name,
      mimeType,
    })

    const resumeId = await client.mutation(anyApi.resumes.createUploaded, {
      name: trimExtension(file.name),
      originalFileName: file.name,
      mimeType,
      sourceKind,
      storageId: storageId as never,
      fileSizeBytes: file.size,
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

    const resumeId = await client.mutation(anyApi.resumes.createUploaded, {
      name: trimExtension(file.name),
      originalFileName: file.name,
      mimeType,
      sourceKind,
      storageId: storageId as never,
      fileSizeBytes: file.size,
      parsedText: "",
      parseStatus: "failed",
      parseWarnings: [message],
      profile: {
        candidateName: null,
        topSkills: [],
        recentCompanies: [],
      },
    })

    return {
      resumeId,
    }
  }
}

export async function reparseResumeById(
  resumeId: string,
  accessToken: string
): Promise<ParseResumeResult> {
  const client = createConvexClient(accessToken)
  await ensureCurrentUser(client)
  const storedResume = await readStoredResume({
    accessToken,
    resumeId,
  })
  const parseResult = await parseResumeBuffer({
    buffer: storedResume.buffer,
    fileName: storedResume.originalFileName,
    mimeType: storedResume.mimeType,
  })

  await client.mutation(anyApi.resumes.updateParsing, {
    resumeId: resumeId as never,
    parsedText: parseResult.parsedText,
    parseStatus: "success",
    parseWarnings: parseResult.warnings,
    profile: parseResult.profile,
  })

  return parseResult
}

export async function updateResumeTextById(
  resumeId: string,
  parsedText: string,
  accessToken: string
) {
  const normalized = normalizeParsedText(parsedText)

  if (!normalized) {
    throw new Error("Resume text cannot be empty.")
  }

  const client = createConvexClient(accessToken)
  await ensureCurrentUser(client)

  await client.mutation(anyApi.resumes.updateText, {
    resumeId: resumeId as never,
    parsedText: normalized,
    profile: deriveResumeProfile(normalized),
  })
}

export async function createApplicationDraft(
  input: {
    resumeId: string
    jobDescription: string
  },
  accessToken: string
) {
  const client = createConvexClient(accessToken)
  await ensureCurrentUser(client)
  const resume = await client.query(anyApi.resumes.getById, {
    resumeId: input.resumeId as never,
  })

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
  return client.mutation(anyApi.applications.createDraft, {
    resumeId: input.resumeId as never,
    companyName: metadata.companyName,
    roleTitle: metadata.roleTitle,
    jobDescription,
    jobDescriptionHash: createHash("sha256")
      .update(jobDescription)
      .digest("hex"),
    blockingIssues,
  })
}

export async function generateApplicationVariants(
  applicationId: string,
  accessToken: string
): Promise<GenerateCoverLettersResult> {
  const client = createConvexClient(accessToken)
  await ensureCurrentUser(client)
  const application = await client.query(anyApi.applications.getById, {
    applicationId: applicationId as never,
  })

  if (!application) {
    throw new Error("Application not found.")
  }

  if (application.blockingIssues.length > 0) {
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

  await client.mutation(anyApi.applications.persistGenerated, {
    applicationId: applicationId as never,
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
