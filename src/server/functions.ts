import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"

const idSchema = z.object({
  resumeId: z.string().min(1),
})

const applicationIdSchema = z.object({
  applicationId: z.string().min(1),
})

export const uploadResume = createServerFn({ method: "POST" })
  .inputValidator((input: FormData) => input)
  .handler(async ({ data }) => {
    const file = data.get("resume")

    if (!(file instanceof File)) {
      throw new Error("Attach a resume file before uploading.")
    }

    const { uploadResumeFile } = await import("@/server/workflows")
    return uploadResumeFile(file)
  })

export const reparseResume = createServerFn({ method: "POST" })
  .inputValidator(idSchema)
  .handler(async ({ data }) => {
    const { reparseResumeById } = await import("@/server/workflows")
    return reparseResumeById(data.resumeId)
  })

export const updateResumeParsedText = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      resumeId: z.string().min(1),
      parsedText: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    const { updateResumeTextById } = await import("@/server/workflows")
    await updateResumeTextById(data.resumeId, data.parsedText)
  })

export const listResumesServer = createServerFn({ method: "GET" }).handler(
  async () => {
    const { listResumes } = await import("@/server/workflows")
    return listResumes()
  }
)

export const getResume = createServerFn({ method: "GET" })
  .inputValidator(idSchema)
  .handler(async ({ data }) => {
    const { getResumeById } = await import("@/server/workflows")
    return getResumeById(data.resumeId)
  })

export const deleteResume = createServerFn({ method: "POST" })
  .inputValidator(idSchema)
  .handler(async ({ data }) => {
    const { deleteResumeById } = await import("@/server/workflows")
    await deleteResumeById(data.resumeId)
  })

export const getWorkspace = createServerFn({ method: "GET" }).handler(
  async () => {
    const { getWorkspaceSnapshot } = await import("@/server/workflows")
    return getWorkspaceSnapshot()
  }
)

export const createApplication = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      resumeId: z.string().min(1),
      jobDescription: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    const { createApplicationDraft } = await import("@/server/workflows")
    return createApplicationDraft(data)
  })

export const generateVariants = createServerFn({ method: "POST" })
  .inputValidator(applicationIdSchema)
  .handler(async ({ data }) => {
    const { generateApplicationVariants } = await import("@/server/workflows")
    return generateApplicationVariants(data.applicationId)
  })

export const selectVariant = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      applicationId: z.string().min(1),
      variantId: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    const { selectVariantForApplication } = await import("@/server/workflows")
    await selectVariantForApplication(data.applicationId, data.variantId)
  })

export const saveFinalLetter = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      applicationId: z.string().min(1),
      finalLetterMarkdown: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    const { saveFinalLetterForApplication } = await import("@/server/workflows")
    await saveFinalLetterForApplication(
      data.applicationId,
      data.finalLetterMarkdown
    )
  })

export const listApplicationsServer = createServerFn({ method: "GET" })
  .inputValidator(
    z
      .object({
        query: z.string().optional(),
      })
      .optional()
  )
  .handler(async ({ data }) => {
    const { listApplications } = await import("@/server/workflows")
    return listApplications(data?.query)
  })

export const getApplication = createServerFn({ method: "GET" })
  .inputValidator(applicationIdSchema)
  .handler(async ({ data }) => {
    const { getApplicationDetail } = await import("@/server/workflows")
    return getApplicationDetail(data.applicationId)
  })

export const deleteApplication = createServerFn({ method: "POST" })
  .inputValidator(applicationIdSchema)
  .handler(async ({ data }) => {
    const { deleteApplicationById } = await import("@/server/workflows")
    await deleteApplicationById(data.applicationId)
  })
